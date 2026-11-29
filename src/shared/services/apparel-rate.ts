import { and, eq, gte, like, inArray, lt } from 'drizzle-orm';
import { rateLimit } from '@/config/apparel';
import { aiTask, user } from '@/config/db/schema';
import { db } from '@/core/db';
import { AITaskStatus } from '@/extensions/ai';
import { getUuid } from '@/shared/lib/hash';
import { hasSuccessfulPurchase } from '@/shared/services/purchase-access';
import { ApparelRateLimitError } from '@/shared/lib/apparel-rate-error';

// Non-image reservation rows never appear in My images and never consume credits.
const SCENE = 'rate-apparel';
const LEASE_MS = rateLimit.windowMinutes * 60 * 1000;
function isSqliteBusy(error: unknown): boolean {
  for (let depth = 0; error && depth < 4; depth++) {
    if (typeof error !== 'object') return String(error).includes('SQLITE_BUSY');
    const current = error as {
      code?: string;
      message?: string;
      cause?: unknown;
    };
    if (
      current.code === 'SQLITE_BUSY' ||
      current.message?.includes('SQLITE_BUSY')
    )
      return true;
    error = current.cause;
  }
  return false;
}
export async function reserveApparel(
  userId: string,
  amount: number,
  database = db()
) {
  if (!Number.isInteger(amount) || amount < 1 || amount > 10)
    throw new Error('bad_request');
  for (let attempt = 0; ; attempt++) {
    try {
      return await database.transaction(async (tx: any) => {
        // A write locks this user's row on Postgres/MySQL and the writer on SQLite/Turso.
        // Every generation (including single mode) takes the same reservation path.
        await tx.update(user).set({ id: userId }).where(eq(user.id, userId));
        const now = Date.now();
        const since = new Date(now - LEASE_MS);
        const limit = (await hasSuccessfulPurchase(userId, tx))
          ? rateLimit.paidMaxGenerations
          : rateLimit.maxGenerations;
        await tx
          .delete(aiTask)
          .where(
            and(
              eq(aiTask.userId, userId),
              eq(aiTask.scene, SCENE),
              lt(aiTask.updatedAt, since)
            )
          );
        const used = await tx
          .select({ at: aiTask.createdAt })
          .from(aiTask)
          .where(
            and(
              eq(aiTask.userId, userId),
              like(aiTask.scene, 'apparel-%'),
              gte(aiTask.createdAt, since)
            )
          );
        const held = await tx
          .select({ at: aiTask.updatedAt })
          .from(aiTask)
          .where(
            and(
              eq(aiTask.userId, userId),
              eq(aiTask.scene, SCENE),
              gte(aiTask.updatedAt, since)
            )
          );
        const occupied = used.length + held.length;
        if (occupied + amount > limit) {
          // Wait until enough slots for this whole request expire, not just the
          // oldest slot. Live reservations may renew; the next request rechecks.
          const expirations = [...used, ...held]
            .map((row) => new Date(row.at).getTime() + LEASE_MS + 1)
            .sort((a, b) => a - b);
          const availableAt = expirations[occupied + amount - limit - 1];
          throw new ApparelRateLimitError({
            limit,
            windowMinutes: rateLimit.windowMinutes,
            requested: amount,
            used: used.length,
            held: held.length,
            remaining: Math.max(0, limit - occupied),
            retryAfterSeconds: Math.max(
              1,
              Math.ceil((availableAt - now) / 1000)
            ),
          });
        }
        const ids = Array.from({ length: amount }, () => getUuid());
        await tx.insert(aiTask).values(
          ids.map((id) => ({
            id,
            userId,
            mediaType: 'reservation',
            provider: 'internal',
            model: 'rate-limit',
            prompt: '',
            scene: SCENE,
            costCredits: 0,
            status: AITaskStatus.PENDING,
          }))
        );
        return ids;
      });
    } catch (error) {
      if (attempt >= 5 || !isSqliteBusy(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 30 * (attempt + 1)));
    }
  }
}
export async function claimApparel(userId: string, id: string) {
  const rows = await db()
    .update(aiTask)
    .set({ status: AITaskStatus.PROCESSING })
    .where(
      and(
        eq(aiTask.id, id),
        eq(aiTask.userId, userId),
        eq(aiTask.scene, SCENE),
        eq(aiTask.status, AITaskStatus.PENDING),
        gte(aiTask.updatedAt, new Date(Date.now() - LEASE_MS))
      )
    )
    .returning();
  return rows.length === 1;
}
export async function releaseApparel(
  userId: string,
  id: string,
  onlyPending = false
) {
  await db()
    .delete(aiTask)
    .where(
      and(
        eq(aiTask.id, id),
        eq(aiTask.userId, userId),
        eq(aiTask.scene, SCENE),
        onlyPending ? eq(aiTask.status, AITaskStatus.PENDING) : undefined
      )
    );
}

// A live batch renews only its still-queued slots; closing the page expires them
// within one configured window. Absolute cap covers four waves of 11 minutes.
export async function renewApparel(userId: string, ids: string[]) {
  const now = Date.now();
  await db()
    .update(aiTask)
    .set({ updatedAt: new Date(now) })
    .where(
      and(
        eq(aiTask.userId, userId),
        eq(aiTask.scene, SCENE),
        eq(aiTask.status, AITaskStatus.PENDING),
        inArray(aiTask.id, ids),
        gte(aiTask.updatedAt, new Date(now - LEASE_MS)),
        gte(aiTask.createdAt, new Date(now - 44 * 60 * 1000))
      )
    );
}
