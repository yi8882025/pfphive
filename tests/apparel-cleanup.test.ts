import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '../src/core/db';
import { user, credit, aiTask } from '../src/config/db/schema';
import {
  createAITask,
  findAITaskById,
  getStaleApparelTasks,
  updateAITaskById,
} from '../src/shared/models/ai_task';
import { reconcileApparelTask } from '../src/shared/services/apparel-reconcile';
import { models, toolConfigs } from '../src/config/apparel';
import { AITaskStatus } from '../src/extensions/ai';

async function fixture() {
  assert.equal(process.env.DATABASE_PROVIDER, 'sqlite');
  assert.match(
    process.env.DATABASE_URL || '',
    /^file:\/private\/tmp\/ghost-batch2-20261114\//
  );
  const userId = randomUUID(),
    grant = randomUUID();
  await db()
    .insert(user)
    .values({
      id: userId,
      name: 'Cleanup test',
      email: `${userId}@example.test`,
      emailVerified: true,
    });
  await db().insert(credit).values({
    id: grant,
    userId,
    transactionNo: grant,
    transactionType: 'grant',
    transactionScene: 'purchase',
    status: 'active',
    credits: 10,
    remainingCredits: 10,
  });
  const task = await createAITask({
    id: randomUUID(),
    userId,
    mediaType: 'image',
    provider: models.edit.provider,
    model: 'mock',
    prompt: '',
    scene: 'apparel-ghost',
    status: AITaskStatus.PENDING,
    costCredits: 1,
    taskId: 'mock-provider-id',
    createdAt: new Date(Date.now() - 11 * 60_000),
    options: JSON.stringify({
      tool: 'ghost',
      settings: toolConfigs.ghost.defaults,
      inputKey: 'local-input',
      processingMode: 'basic',
    }),
  });
  return {
    task,
    grant,
    balance: async () =>
      (await db().select().from(credit).where(eq(credit.id, grant)))[0]
        .remainingCredits,
  };
}
function transport(state: any) {
  return {
    getApimartKey: async () => 'mock-only',
    getImageEdit: async () => state,
    getPrivateStorage: async () => ({
      bucket: 'private-test',
      storage: { uploadFile: async () => ({ success: true }) },
    }),
    processResult: async () => ({
      body: Buffer.from('local-only'),
      ext: 'jpg',
      contentType: 'image/jpeg',
      width: 2048,
      height: 2048,
    }),
  } as any;
}
test('stale timeout refunds once, including concurrent query/cleanup and late success', async () => {
  const { task, balance } = await fixture();
  assert.equal(await balance(), 9);
  assert.ok(
    (await getStaleApparelTasks(20)).some((x: any) => x.id === task.id)
  );
  const results = await Promise.allSettled([
    reconcileApparelTask(task, transport({ status: 'pending' })),
    reconcileApparelTask(task, transport({ status: 'pending' })),
  ]);
  assert.ok(results.some((r) => r.status === 'fulfilled'));
  await reconcileApparelTask(
    await findAITaskById(task.id),
    transport({ status: 'pending' })
  );
  assert.equal(await balance(), 10);
  assert.equal((await findAITaskById(task.id)).status, 'failed');
  assert.ok(
    !(await getStaleApparelTasks(20)).some((x: any) => x.id === task.id)
  );
  await updateAITaskById(task.id, { status: AITaskStatus.SUCCESS });
  assert.equal((await findAITaskById(task.id)).status, 'failed');
  let calls = 0;
  const mock = transport({ status: 'pending' });
  mock.getImageEdit = async () => {
    calls++;
    throw Error('must not poll');
  };
  await reconcileApparelTask(await findAITaskById(task.id), mock);
  assert.equal(calls, 0);
  assert.equal(await balance(), 10);
});
test('provider success after ten minutes completes private postprocessing without refund', async () => {
  const { task, balance } = await fixture();
  const response = await reconcileApparelTask(
    task,
    transport({
      status: 'success',
      imageUrl: 'https://provider.invalid/private-output',
      costUsd: 0.0085,
    })
  );
  const body = await response.json();
  assert.equal(body.data.status, 'success');
  assert.match(body.data.url, /^\/api\/apparel\/preview\?id=/);
  assert.doesNotMatch(JSON.stringify(body), /provider.invalid/);
  assert.equal(await balance(), 9);
  const saved = await findAITaskById(task.id);
  assert.equal(saved.status, 'success');
  assert.equal(saved.taskResult, null);
  await updateAITaskById(task.id, {
    status: AITaskStatus.FAILED,
    creditId: task.creditId,
  });
  assert.equal(await balance(), 9);
  assert.equal((await findAITaskById(task.id)).status, 'success');
});
test('failed provider and absent provider ID are recovered with a single refund', async () => {
  for (const state of [
    { status: 'failed', reason: 'mock failure', costUsd: null },
    null,
  ]) {
    const { task, balance } = await fixture();
    const mock = transport(state);
    if (!state) {
      await db()
        .update(aiTask)
        .set({ taskId: null })
        .where(eq(aiTask.id, task.id));
      mock.getImageEdit = async () => {
        throw Error('no provider task');
      };
    }
    await reconcileApparelTask(await findAITaskById(task.id), mock);
    assert.equal(await balance(), 10);
  }
});

test('deleted running jobs settle without recreating private images', async () => {
  const { task, balance } = await fixture();
  await db()
    .update(aiTask)
    .set({ deletedAt: new Date() })
    .where(eq(aiTask.id, task.id));
  const mock = transport({
    status: 'success',
    imageUrl: 'https://provider.invalid/deleted',
    costUsd: null,
  });
  mock.processResult = async () => {
    throw Error('deleted photo must not be processed');
  };
  const response = await reconcileApparelTask(task, mock);
  assert.equal((await response.json()).data.status, 'success');
  assert.equal(await balance(), 9);
  assert.equal((await findAITaskById(task.id)).taskResult, null);
});
