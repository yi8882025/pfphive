import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '@/core/db';
import {
  user,
  credit,
  order,
  aiTask,
  config,
  userEvent,
} from '@/config/db/schema';
import { TRIAL_POLICY } from '@/shared/lib/trial-policy';
import { getPurchaseAccess } from '@/shared/services/purchase-access';
import { createAITask, updateAITaskById } from '@/shared/models/ai_task';
import { recordOrderEvents } from '@/shared/services/user-events';
import { receiveClientEvent } from '@/shared/services/client-events';

const database = db();
async function account(policy: string | null = TRIAL_POLICY, amount = 3) {
  const id = randomUUID();
  await database.insert(user).values({
    id,
    name: 'Synthetic acceptance',
    email: `${id}@example.test`,
    emailVerified: true,
    trialPolicy: policy,
  });
  await grant(id, amount, 'trial', 3);
  return id;
}
async function grant(userId: string, amount: number, scene: string, days = 1) {
  const id = randomUUID();
  await database.insert(credit).values({
    id,
    userId,
    transactionNo: id,
    transactionType: 'grant',
    transactionScene: scene,
    status: 'active',
    credits: amount,
    remainingCredits: amount,
    expiresAt: new Date(Date.now() + days * 86400000),
  });
  return id;
}
async function generate(userId: string, mode: 'basic' | 'standard') {
  return createAITask({
    id: randomUUID(),
    userId,
    mediaType: 'image',
    provider: 'synthetic',
    model: 'local-fixture',
    prompt: '',
    scene: 'apparel-ghost',
    options: JSON.stringify({ processingMode: mode }),
    processingMode: mode,
    status: 'pending',
    costCredits: mode === 'standard' ? 2 : 1,
  });
}
async function paid(
  userId: string,
  status = 'paid',
  paidAt: Date | null = new Date()
) {
  const id = randomUUID();
  await database.insert(order).values({
    id,
    orderNo: id,
    userId,
    userEmail: `${userId}@example.test`,
    status,
    amount: 499,
    currency: 'usd',
    productId: 'credits-20',
    paymentType: 'one-time',
    paymentProvider: 'stripe',
    checkoutInfo: JSON.stringify({
      funnel: {
        path: '/flat-lay',
        entry: 'restricted_standard',
        mode: 'standard',
      },
    }),
    paidAt,
    creditsAmount: 20,
  });
  return id;
}

test('one Standard trial uses its full balance; failure restores credits; surplus credits never require a purchase unlock', async () => {
  const id = await account(TRIAL_POLICY, 2);
  const task = await generate(id, 'standard');
  await assert.rejects(() => generate(id, 'standard'), /[Ii]nsufficient/);
  await updateAITaskById(task.id, {
    status: 'failed',
    creditId: task.creditId,
  });
  const restored = await generate(id, 'standard');
  await updateAITaskById(restored.id, { status: 'success' });
  await grant(id, 2, 'gift');
  assert.equal((await getPurchaseAccess(id)).standardAvailable, true);
  await generate(id, 'standard');
});

test('Standard is the only mode accepted by generation endpoints', async () => {
  const { parseProcessingMode } = await import('@/config/apparel');
  assert.equal(parseProcessingMode(undefined), 'standard');
  assert.equal(parseProcessingMode('standard'), 'standard');
  assert.equal(parseProcessingMode('basic'), null);
});

test('verified new accounts receive exactly two trial credits once; legacy grants are unchanged', async () => {
  const { grantCreditsForNewUser } = await import('@/shared/models/credit');
  process.env.INITIAL_CREDITS_ENABLED = 'true';
  process.env.INITIAL_CREDITS_AMOUNT = '3';
  await database
    .insert(config)
    .values({ name: 'initial_credits_enabled', value: 'true' })
    .onConflictDoUpdate({ target: config.name, set: { value: 'true' } });
  await database
    .insert(config)
    .values({ name: 'initial_credits_amount', value: '3' })
    .onConflictDoUpdate({ target: config.name, set: { value: '3' } });
  for (const [policy, expected] of [
    [TRIAL_POLICY, 2],
    [null, 3],
  ] as const) {
    const id = randomUUID();
    const [created] = await database
      .insert(user)
      .values({
        id,
        name: 'Synthetic',
        email: `${id}@example.test`,
        emailVerified: false,
        trialPolicy: policy,
      })
      .returning();
    await grantCreditsForNewUser(created);
    assert.equal(
      (await database.select().from(credit).where(eq(credit.userId, id)))
        .length,
      0
    );
    await database
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.id, id));
    await grantCreditsForNewUser({ ...created, emailVerified: true });
    await grantCreditsForNewUser({ ...created, emailVerified: true });
    const grants = await database
      .select()
      .from(credit)
      .where(eq(credit.userId, id));
    assert.equal(grants.length, 1);
    assert.equal(grants[0].credits, expected);
  }
});

test('existing account retains unrestricted Standard and earliest-expiry debit order', async () => {
  const id = await account(null, 6);
  const purchased = await grant(id, 4, 'payment', 1);
  await generate(id, 'standard');
  await generate(id, 'standard');
  assert.equal((await getPurchaseAccess(id)).standardUnlocked, true);
  const [row] = await database
    .select()
    .from(credit)
    .where(eq(credit.id, purchased));
  assert.equal(row.remainingCredits, 0);
});

test('pending/unpaid checkout never unlocks; paid receipt unlocks remaining trial credits', async () => {
  const id = await account();
  const first = await generate(id, 'standard');
  await updateAITaskById(first.id, { status: 'success' });
  await paid(id, 'created', null);
  assert.equal((await getPurchaseAccess(id)).standardAvailable, true);
  await paid(id);
  const purchased = await grant(id, 20, 'payment', 1);
  assert.equal((await getPurchaseAccess(id)).standardUnlocked, true);
  const next = await generate(id, 'standard');
  const [debit] = await database
    .select()
    .from(credit)
    .where(eq(credit.id, next.creditId!));
  const sources = JSON.parse(debit.consumedDetail!);
  assert.equal(sources.length, 2);
  assert.equal(sources[0].creditsConsumed, 1);
  assert.equal(sources[1].creditId, purchased);
  await updateAITaskById(next.id, {
    status: 'failed',
    creditId: next.creditId,
  });
  const [restored] = await database
    .select()
    .from(credit)
    .where(eq(credit.id, purchased));
  assert.equal(restored.remainingCredits, 20);
});

test('two concurrent requests cannot spend the same single-image trial', async () => {
  const id = await account(TRIAL_POLICY, 2);
  const results = await Promise.allSettled([
    generate(id, 'standard'),
    generate(id, 'standard'),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  const rows = await database
    .select()
    .from(aiTask)
    .where(eq(aiTask.userId, id));
  assert.equal(rows.length, 1);
});

test('payment and grant events are idempotent, ordered and joined to the real order', async () => {
  const id = await account();
  const orderNo = await paid(id);
  const creditId = await grant(id, 20, 'payment');
  await database.update(credit).set({ orderNo }).where(eq(credit.id, creditId));
  await recordOrderEvents(orderNo);
  await recordOrderEvents(orderNo);
  const rows: (typeof userEvent.$inferSelect)[] = await database
    .select()
    .from(userEvent)
    .where(eq(userEvent.userId, id));
  assert.equal(rows.filter((r) => r.kind === 'payment_succeeded').length, 1);
  const grants = rows.filter((r) => r.kind === 'credits_granted');
  assert.equal(grants.length, 1);
  const detail = JSON.parse(grants[0].detail);
  assert.equal(detail.orderNo, orderNo);
  assert.equal(detail.credits, 20);
  assert.equal(detail.planId, 'credits-20');
  assert.equal(detail.path, '/flat-lay');
});

test('a browser cannot forge payment or credit fulfillment events', async () => {
  const id = await account();
  for (const kind of [
    'payment_succeeded',
    'credits_granted',
    'checkout_started',
  ]) {
    const req = new Request('http://localhost/api/events', {
      method: 'POST',
      headers: {
        origin: 'http://localhost',
        'content-type': 'application/json',
        'x-forwarded-for': randomUUID(),
        'user-agent': 'Acceptance',
      },
      body: JSON.stringify({ kind, detail: {} }),
    });
    assert.equal(
      (await receiveClientEvent(req, async () => ({ id }))).status,
      400
    );
  }
});
