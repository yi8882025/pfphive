import { recordTaskEvent } from '@/shared/services/user-events';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  like,
  lt,
  ne,
  sql,
} from 'drizzle-orm';

import { db } from '@/core/db';
import { aiTask, credit, user } from '@/config/db/schema';
import { getPurchaseAccess } from '@/shared/services/purchase-access';
import { AITaskStatus } from '@/extensions/ai';
import { appendUserToResult, User } from '@/shared/models/user';
import { classifyApparelFailure } from '@/shared/lib/apparel-failure';

import { consumeCredits, CreditStatus } from './credit';

export type AITask = typeof aiTask.$inferSelect & {
  user?: User;
};
export type NewAITask = typeof aiTask.$inferInsert;
export type UpdateAITask = Partial<Omit<NewAITask, 'id' | 'createdAt'>>;

export async function createAITask(newAITask: NewAITask) {
  // Options are built by the server; legacy apparel jobs used the basic model.
  if (newAITask.scene?.startsWith('apparel-')) {
    let mode = 'basic';
    try {
      mode =
        JSON.parse(newAITask.options || '{}').processingMode === 'standard'
          ? 'standard'
          : 'basic';
    } catch {}
    newAITask = { ...newAITask, processingMode: mode };
  }
  const result = await db().transaction(async (tx: any) => {
    let trialFirst = false;
    if (newAITask.scene === 'anime-avatar') {
      await tx.update(user).set({ id: newAITask.userId }).where(eq(user.id, newAITask.userId));
      const [active] = await tx.select({ id: aiTask.id }).from(aiTask).where(and(eq(aiTask.userId, newAITask.userId), eq(aiTask.scene, 'anime-avatar'), sql`${aiTask.status} in ('pending', 'processing')`)).limit(1);
      if (active) throw new Error('generation_in_progress');
    }
    if (newAITask.scene?.startsWith('apparel-')) {
      // Serialize the quota check with task creation and its debit on every DB.
      await tx
        .update(user)
        .set({ id: newAITask.userId })
        .where(eq(user.id, newAITask.userId));
      const access = await getPurchaseAccess(newAITask.userId, tx);
      trialFirst = access.trialPolicy;
      if (newAITask.processingMode === 'standard' && !access.standardAvailable)
        throw new Error('standard_purchase_required');
    }
    // 1. create task record
    const [taskResult] = await tx.insert(aiTask).values(newAITask).returning();

    if (newAITask.costCredits && newAITask.costCredits > 0) {
      // 2. consume credits
      const consumedCredit = await consumeCredits({
        userId: newAITask.userId,
        credits: newAITask.costCredits,
        scene: newAITask.scene,
        description: `generate ${newAITask.mediaType}`,
        metadata: JSON.stringify({
          type: 'ai-task',
          mediaType: taskResult.mediaType,
          taskId: taskResult.id,
        }),
        tx,
        trialFirst,
      });

      // 3. update task record with consumed credit id
      if (consumedCredit && consumedCredit.id) {
        taskResult.creditId = consumedCredit.id;
        await tx
          .update(aiTask)
          .set({ creditId: consumedCredit.id })
          .where(eq(aiTask.id, taskResult.id));
      }
    }

    return taskResult;
  });

  await recordTaskEvent(result, 'generate_start');
  return result;
}

export async function findAITaskById(id: string) {
  const [result] = await db().select().from(aiTask).where(eq(aiTask.id, id));
  return result;
}

export async function updateAITaskById(id: string, updateAITask: UpdateAITask) {
  // Covers generation-start failures from clients predating the category field.
  if (
    updateAITask.status === AITaskStatus.FAILED &&
    !updateAITask.failureReason
  ) {
    let reason = '';
    try {
      reason = JSON.parse(updateAITask.taskInfo || '{}').errorMessage || '';
    } catch {}
    updateAITask = {
      ...updateAITask,
      failureReason: classifyApparelFailure(
        reason,
        reason.startsWith('apimart') ? 'provider' : 'other'
      ),
    };
  }
  const result = await db().transaction(async (tx: any) => {
    // Lock this task before reading its terminal state or its debit. This write
    // serializes concurrent polling/sweeps on SQLite, PostgreSQL and MySQL.
    await tx
      .update(aiTask)
      .set({ id, updatedAt: sql`${aiTask.updatedAt}` })
      .where(eq(aiTask.id, id));
    const [current] = await tx.select().from(aiTask).where(eq(aiTask.id, id));
    if (!current) return;
    if ([AITaskStatus.SUCCESS, AITaskStatus.FAILED].includes(current.status))
      return current;
    // The debit belongs to the stored task, never to a caller-supplied ID.
    updateAITask = { ...updateAITask, creditId: current.creditId };
    // task failed, Revoke credit consumption record
    if (updateAITask.status === AITaskStatus.FAILED && updateAITask.creditId) {
      // get consumed credit record
      const [consumedCredit] = await tx
        .select()
        .from(credit)
        .where(eq(credit.id, updateAITask.creditId));
      if (consumedCredit && consumedCredit.status === CreditStatus.ACTIVE) {
        const consumedItems = JSON.parse(consumedCredit.consumedDetail || '[]');

        // console.log('consumedItems', consumedItems);

        // add back consumed credits
        await Promise.all(
          consumedItems.map((item: any) => {
            if (item && item.creditId && item.creditsConsumed > 0) {
              return tx
                .update(credit)
                .set({
                  remainingCredits: sql`${credit.remainingCredits} + ${item.creditsConsumed}`,
                })
                .where(
                  and(
                    eq(credit.id, item.creditId),
                    eq(credit.status, CreditStatus.ACTIVE)
                  )
                );
            }
          })
        );

        // delete consumed credit record
        await tx
          .update(credit)
          .set({
            status: CreditStatus.DELETED,
          })
          .where(eq(credit.id, updateAITask.creditId));
      }
    }

    // update task
    await tx.update(aiTask).set(updateAITask).where(eq(aiTask.id, id));
    const [result] = await tx.select().from(aiTask).where(eq(aiTask.id, id));

    return result;
  });

  if (
    result?.status === AITaskStatus.SUCCESS ||
    result?.status === AITaskStatus.FAILED
  )
    await recordTaskEvent(
      result,
      result.status === AITaskStatus.SUCCESS
        ? 'generate_success'
        : 'generate_failed'
    );
  return result;
}

export async function getAITasksCount({
  userId,
  status,
  mediaType,
  provider,
}: {
  userId?: string;
  status?: string;
  mediaType?: string;
  provider?: string;
}): Promise<number> {
  const [result] = await db()
    .select({ count: count() })
    .from(aiTask)
    .where(
      and(
        ne(aiTask.scene, 'rate-apparel'),
        userId ? eq(aiTask.userId, userId) : undefined,
        mediaType ? eq(aiTask.mediaType, mediaType) : undefined,
        provider ? eq(aiTask.provider, provider) : undefined,
        status ? eq(aiTask.status, status) : undefined
      )
    );

  return result?.count || 0;
}

export async function getAITasks({
  userId,
  status,
  mediaType,
  provider,
  page = 1,
  limit = 30,
  getUser = false,
}: {
  userId?: string;
  status?: string;
  mediaType?: string;
  provider?: string;
  page?: number;
  limit?: number;
  getUser?: boolean;
}): Promise<AITask[]> {
  const result = await db()
    .select()
    .from(aiTask)
    .where(
      and(
        ne(aiTask.scene, 'rate-apparel'),
        userId ? eq(aiTask.userId, userId) : undefined,
        mediaType ? eq(aiTask.mediaType, mediaType) : undefined,
        provider ? eq(aiTask.provider, provider) : undefined,
        status ? eq(aiTask.status, status) : undefined
      )
    )
    .orderBy(desc(aiTask.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);

  if (getUser) {
    return appendUserToResult(result);
  }

  return result;
}

export async function getStaleApparelTasks(limit = 10) {
  return db()
    .select()
    .from(aiTask)
    .where(
      and(
        like(aiTask.scene, 'apparel-%'),
        inArray(aiTask.status, [AITaskStatus.PENDING, AITaskStatus.PROCESSING]),
        lt(aiTask.createdAt, new Date(Date.now() - 10 * 60 * 1000))
      )
    )
    .orderBy(asc(aiTask.createdAt))
    .limit(Math.min(20, Math.max(1, limit)));
}
