import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test, before, after } from 'node:test';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { eq } from 'drizzle-orm';

import {
  credit,
  order,
  paymentEvent,
  paymentSubscriptionSlot,
  paymentCheckoutSlot,
  subscription,
  user,
} from '@/config/db/schema';
import {
  WaffoProvider,
  moneyMinor,
  paymentKey,
  type WaffoSession,
} from '@/extensions/payment/waffo';
import {
  reserveWaffoOrder,
  cancelWaffoSubscription,
  settleWaffoSession,
} from '@/shared/models/waffo-payment';
import { updateOrderInTransaction, OrderStatus } from '@/shared/models/order';
import { calculateCreditExpirationTime } from '@/shared/models/credit';
import {
  PaymentInterval,
  PaymentType,
  type PaymentProvider,
} from '@/extensions/payment/types';

import { openPaymentTestDatabase } from './helpers/waffo-test-database';
import { envConfigs } from '@/config';
import {
  resumeWaffoCheckout,
  markExpiredWaffoCheckoutForReview,
} from '@/shared/models/waffo-checkout';

// Synthetic provider fixtures exercise the ledger and SDK signature verifier.
// They do NOT stand in for merchant sandbox checkout, GraphQL schema or delivery tests.
let url: string;
let client: ReturnType<typeof createClient>;
let database: ReturnType<typeof drizzle>;
let connect: () => ReturnType<typeof createClient>;
let runId: string;
const initialDatabaseConfig = {
  database_url: envConfigs.database_url,
  database_auth_token: envConfigs.database_auth_token,
  database_provider: envConfigs.database_provider,
  db_singleton_enabled: envConfigs.db_singleton_enabled,
};
before(async () => {
  const testDb = await openPaymentTestDatabase();
  ({ url, client, database, connect, runId } = testDb);
  envConfigs.database_url = url;
  envConfigs.database_auth_token = testDb.authToken;
  envConfigs.database_provider = testDb.remote ? 'turso' : 'sqlite';
  envConfigs.db_singleton_enabled = 'false';
});
after(() => {
  client?.close();
  Object.assign(envConfigs, initialDatabaseConfig);
});
let n = 0;
async function fixture(recurring = false) {
  const id = `fixture-${runId}-${++n}`;
  await database.insert(user).values({
    id,
    name: 'Synthetic buyer',
    email: `${id}@example.invalid`,
    emailVerified: true,
  });
  const saved = {
    id,
    orderNo: id,
    userId: id,
    status: 'pending',
    amount: 999,
    currency: 'usd',
    paymentProvider: 'waffo',
    paymentEnvironment: 'test',
    paymentStoreId: 'STO_fixture',
    paymentProductId: 'PROD_fixture',
    productId: recurring ? 'test-monthly' : 'test-once',
    checkoutInfo: '{}',
    paymentType: recurring ? 'subscription' : 'one-time',
    creditsAmount: 60,
    creditsValidDays: recurring ? 31 : 365,
  };
  await reserveWaffoOrder(saved, database);
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - 1);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const session: WaffoSession = {
    provider: 'waffo',
    waffo: {
      environment: 'test',
      storeId: 'STO_fixture',
      snapshot: {
        id: `ORD_${id}`,
        status: recurring ? 'active' : 'completed',
        testMode: true,
        updatedAt: new Date().toISOString(),
        store: { id: 'STO_fixture' },
        orderMerchantExternalId: id,
        merchantProvidedBuyerIdentity: id,
        ...(recurring
          ? {
              subscriptionProduct: { id: 'PROD_fixture' },
              billingPeriod: 'monthly',
              currentPeriodStart: start.toISOString(),
              currentPeriodEnd: end.toISOString(),
            }
          : { onetimeProduct: { id: 'PROD_fixture' } }),
        payments: [
          {
            id: `PAY_${id}`,
            status: 'succeeded',
            createdAt: new Date().toISOString(),
            pspAmountDetails: { amount: '10.99', currency: 'USD' },
            snapshotAmountDetails: {
              subtotal: '9.99',
              taxAmount: '1.00',
              total: '10.99',
              currency: 'USD',
            },
            refunds: [],
          },
        ],
      },
    },
  };
  return { id, session, saved, end };
}
async function read(id: string) {
  return (await database.select().from(order).where(eq(order.orderNo, id)))[0];
}
async function grants(id: string) {
  return database.select().from(credit).where(eq(credit.userId, id));
}
async function retry<T>(work: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await work();
    } catch (e) {
      let cause: any = e;
      let transportInterrupted = false;
      for (let depth = 0; cause && depth < 8; depth++, cause = cause.cause) {
        if (['UND_ERR_SOCKET', 'ECONNRESET', 'ETIMEDOUT'].includes(cause.code))
          transportInterrupted = true;
      }
      if (
        i >= 12 ||
        (!transportInterrupted &&
          !/SQLITE_BUSY|database is locked|SQLITE_LOCKED/i.test(String(e)))
      )
        throw e;
      if (transportInterrupted)
        console.error(
          'Replaying an idempotent ledger operation after interrupted transport'
        );
      await new Promise((r) => setTimeout(r, transportInterrupted ? 250 : 20));
    }
  }
}

test('fixed-point money rejects missing, floating precision, negatives and unsupported currencies', () => {
  assert.equal(moneyMinor('10.99', 'USD'), 1099);
  for (const value of [undefined, 10.99, '10.999', '-1', 'NaN', '1e2'])
    assert.throws(() => moneyMinor(value, 'usd'));
  assert.equal(moneyMinor('1000', 'JPY'), 1000);
  assert.throws(() => moneyMinor('1', 'XXX'));
});
test('tax is separate from configured price and callback/webhook concurrency grants once', async () => {
  const f = await fixture();
  const clients = Array.from({ length: 12 }, () => connect());
  try {
    const results = await Promise.allSettled(
      clients.map((c) =>
        retry(() => settleWaffoSession(structuredClone(f.session), drizzle(c)))
      )
    );
    for (const result of results)
      if (result.status === 'rejected') throw result.reason;
  } finally {
    clients.forEach((c) => c.close());
  }
  assert.equal((await read(f.id)).status, 'paid');
  assert.equal((await grants(f.id)).length, 1);
  assert.equal((await grants(f.id))[0].remainingCredits, 60);
});
test('large packs grant exactly 900 or 2400 credits once, and reject underpayment', async () => {
  for (const [productId, amount, credits] of [
    ['credits-900', 3999, 900],
    ['credits-2400', 9999, 2400],
  ] as const) {
    const f = await fixture();
    await database
      .update(order)
      .set({ productId, amount, creditsAmount: credits })
      .where(eq(order.orderNo, f.id));
    const payment = f.session.waffo!.snapshot.payments[0];
    const total = (amount / 100).toFixed(2);
    payment.pspAmountDetails!.amount = total;
    payment.snapshotAmountDetails = {
      subtotal: total,
      total,
      taxAmount: '0.00',
      currency: 'USD',
    };
    const wrong = structuredClone(f.session);
    wrong.waffo!.snapshot.payments[0].snapshotAmountDetails.subtotal = '14.99';
    await assert.rejects(settleWaffoSession(wrong, database));
    assert.equal((await grants(f.id)).length, 0);
    await settleWaffoSession(f.session, database);
    await settleWaffoSession(f.session, database);
    const rows = await grants(f.id);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].remainingCredits, credits);
    assert.equal((await read(f.id)).status, 'paid');
  }
});
test('wrong identity, product, store, environment, money or currency rolls everything back', async () => {
  for (const mutate of [
    (s: any) => (s.snapshot.merchantProvidedBuyerIdentity = 'attacker'),
    (s: any) => (s.snapshot.onetimeProduct.id = 'PROD_other'),
    (s: any) => (s.snapshot.store.id = 'STO_other'),
    (s: any) => (s.environment = 'prod'),
    (s: any) => (s.snapshot.payments[0].pspAmountDetails.amount = '0.01'),
    (s: any) => (s.snapshot.payments[0].snapshotAmountDetails.currency = 'EUR'),
  ]) {
    const f = await fixture();
    mutate(f.session.waffo);
    await assert.rejects(settleWaffoSession(f.session, database));
    assert.equal((await read(f.id)).status, 'pending');
    assert.equal((await grants(f.id)).length, 0);
  }
});
test('transaction failure after claim rolls back order, grant and dedupe marker', async () => {
  const f = await fixture();
  // A deliberate unique collision forces the actual INSERT inside the transaction to fail.
  await database.insert(credit).values({
    id: `collision-${f.id}`,
    userId: f.id,
    transactionNo: `payment-grant-${f.id}`,
    transactionType: 'consume',
    credits: 0,
    status: 'active',
  });
  await assert.rejects(settleWaffoSession(f.session, database));
  assert.equal((await read(f.id)).status, 'pending');
  assert.equal((await read(f.id)).paymentBusinessKey, null);
});
test('full refunds revoke only original unused batch and duplicates cannot debit twice', async () => {
  const f = await fixture();
  await settleWaffoSession(f.session, database);
  f.session.waffo!.snapshot.payments[0].refunds = [
    {
      id: 'REF_' + f.id,
      status: 'succeeded',
      pspAmountDetails: { amount: '10.99', currency: 'USD' },
    },
  ];
  await settleWaffoSession(f.session, database);
  await settleWaffoSession(f.session, database);
  assert.equal((await read(f.id)).status, 'refunded');
  const rows = await grants(f.id);
  assert.equal(rows.length, 2);
  assert.equal(
    rows.find((r) => r.transactionType === 'grant')!.remainingCredits,
    0
  );
  assert.equal(rows.find((r) => r.transactionType === 'consume')!.credits, -60);
});
test('partial refunds require review; later full refund reclaims remaining balance', async () => {
  const f = await fixture();
  await settleWaffoSession(f.session, database);
  const [grant] = await grants(f.id);
  await database
    .update(credit)
    .set({ remainingCredits: 40 })
    .where(eq(credit.id, grant.id));
  const refunds = f.session.waffo!.snapshot.payments[0].refunds;
  refunds.push({
    id: 'REF_partial_' + f.id,
    status: 'succeeded',
    pspAmountDetails: { amount: '1.00', currency: 'USD' },
  });
  await settleWaffoSession(f.session, database);
  assert.equal((await read(f.id)).status, 'manual_review');
  assert.equal((await grants(f.id))[0].remainingCredits, 40);
  refunds.push({
    id: 'REF_rest_' + f.id,
    status: 'succeeded',
    pspAmountDetails: { amount: '9.99', currency: 'USD' },
  });
  await settleWaffoSession(f.session, database);
  assert.equal((await read(f.id)).status, 'refunded');
  assert.equal((await read(f.id)).refundCredits, 40);
  assert((await read(f.id)).refundedAt instanceof Date);
  assert.equal(
    (await grants(f.id)).find((r) => r.transactionType === 'grant')!
      .remainingCredits,
    0
  );
});
test('refund before payment notification never leaves spendable credits', async () => {
  const f = await fixture();
  f.session.waffo!.snapshot.payments[0].refunds = [
    {
      id: 'REF_early_' + f.id,
      status: 'succeeded',
      pspAmountDetails: { amount: '10.99', currency: 'USD' },
    },
  ];
  await settleWaffoSession(f.session, database);
  assert.equal((await read(f.id)).status, 'refunded');
  assert.equal(
    (await grants(f.id))
      .filter((r) => r.transactionType === 'grant')
      .reduce((s, r) => s + r.remainingCredits, 0),
    0
  );
});
test('monthly expiry is real period end, renewal payment IDs grant once, past_due/canceling do not grant', async () => {
  const f = await fixture(true);
  await settleWaffoSession(f.session, database);
  assert.equal((await grants(f.id))[0].expiresAt!.getTime(), f.end.getTime());
  assert.equal(
    calculateCreditExpirationTime({
      creditsValidDays: 0,
      currentPeriodEnd: f.end,
    })!.getTime(),
    f.end.getTime()
  );
  const snapshot = f.session.waffo!.snapshot;
  snapshot.status = 'past_due';
  snapshot.updatedAt = new Date(
    Date.parse(snapshot.updatedAt) + 1000
  ).toISOString();
  await settleWaffoSession(f.session, database);
  assert.equal((await grants(f.id)).length, 1);
  snapshot.status = 'canceling';
  snapshot.updatedAt = new Date(
    Date.parse(snapshot.updatedAt) + 1000
  ).toISOString();
  await settleWaffoSession(f.session, database);
  assert.equal((await grants(f.id)).length, 1);
  const [sub] = await database
    .select()
    .from(subscription)
    .where(eq(subscription.userId, f.id));
  assert.equal(sub.status, 'pending_cancel');
  await assert.rejects(
    reserveWaffoOrder(
      {
        ...f.saved,
        id: 'duplicate-' + f.id,
        orderNo: 'duplicate-' + f.id,
        paymentProductId: 'PROD_other',
      },
      database
    )
  );
  snapshot.status = 'active';
  snapshot.updatedAt = new Date(
    Date.parse(snapshot.updatedAt) + 1000
  ).toISOString();
  const nextStart = new Date(f.end);
  const nextEnd = new Date(nextStart);
  nextEnd.setUTCMonth(nextEnd.getUTCMonth() + 1);
  snapshot.currentPeriodStart = nextStart.toISOString();
  snapshot.currentPeriodEnd = nextEnd.toISOString();
  snapshot.payments.push({
    ...structuredClone(snapshot.payments[0]),
    id: 'PAY_renew_' + f.id,
    createdAt: nextStart.toISOString(),
  });
  await settleWaffoSession(f.session, database);
  await settleWaffoSession(f.session, database);
  assert.equal((await grants(f.id)).length, 2);
  assert.equal((await grants(f.id))[1].expiresAt!.getTime(), nextEnd.getTime());
});
test('missing subscription period rolls back and historical unseen charges require review', async () => {
  const f = await fixture(true);
  const snapshot = f.session.waffo!.snapshot;
  delete snapshot.currentPeriodEnd;
  await assert.rejects(settleWaffoSession(f.session, database));
  assert.equal((await grants(f.id)).length, 0);
  snapshot.currentPeriodEnd = f.end.toISOString();
  snapshot.payments[0].createdAt = '2020-01-01T00:00:00Z';
  await settleWaffoSession(f.session, database);
  assert.equal((await read(f.id)).status, 'manual_review');
  assert.equal((await grants(f.id)).length, 0);
});
test('SDK verifier rejects tampering/mode mismatch and checkout never persists token', async () => {
  const f = await fixture();
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  process.env.WAFFO_WEBHOOK_TEST_PUBLIC_KEY = publicKey
    .export({ type: 'spki', format: 'pem' })
    .toString();
  const snapshot = f.session.waffo!.snapshot;
  const sdk = {
    graphql: {
      query: async ({ query }: { query: string }) => {
        if (query.includes('Product(id:')) {
          assert.match(query, /query \(\$id: String!\)/);
          assert.ok(!query.includes('ID!'));
        }
        return {
          data: {
            onetimeOrders: [snapshot],
            subscriptionOrders: [],
            subscriptionProduct: {
              id: 'PROD_fixture',
              store: { id: 'STO_fixture' },
              status: 'active',
              billingPeriod: 'monthly',
              prices: [{ currency: 'USD', priceInfo: { amount: '9.99' } }],
            },
          },
        };
      },
    },
    checkout: {
      authenticated: {
        create: async () => ({
          sessionId: 'session-fixture',
          checkoutUrl:
            'https://checkout.waffo.ai/session#token=synthetic-token',
          token: 'synthetic-token',
          expiresAt: '2099-01-01',
        }),
      },
    },
  };
  const provider = new WaffoProvider(
    {
      environment: 'test',
      merchantId: 'MER_fixture',
      storeId: 'STO_fixture',
      enabled: true,
    },
    sdk as any
  );
  const event = {
    id: 'EV_' + f.id,
    eventId: 'PAY_' + f.id,
    eventType: 'order.completed',
    timestamp: new Date().toISOString(),
    storeId: 'STO_fixture',
    storeName: 'Fixture',
    mode: 'test',
    data: {
      orderId: snapshot.id,
      orderMerchantExternalId: f.id,
      merchantProvidedBuyerIdentity: f.id,
      paymentId: 'PAY_' + f.id,
      paymentStatus: 'succeeded',
      chargedAmount: '10.99',
      listPrice: { subtotal: '9.99', taxAmount: '1.00', total: '10.99' },
      currency: 'USD',
    },
  };
  function request(payload: any, tamper = false) {
    const raw = JSON.stringify(payload);
    const timestamp = Date.now();
    const signature = sign(
      'RSA-SHA256',
      Buffer.from(`${timestamp}.${raw}`),
      privateKey
    ).toString('base64');
    return new Request('https://example.invalid/notify', {
      method: 'POST',
      headers: { 'x-waffo-signature': `t=${timestamp},v1=${signature}` },
      body: tamper ? raw + ' ' : raw,
    });
  }
  const verified = await provider.getPaymentEvent({ req: request(event) });
  await settleWaffoSession(verified.paymentSession as WaffoSession, database);
  await settleWaffoSession(verified.paymentSession as WaffoSession, database);
  assert.equal(
    (
      await database
        .select()
        .from(paymentEvent)
        .where(eq(paymentEvent.orderNo, f.id))
    ).length,
    1
  );
  await assert.rejects(provider.getPaymentEvent({ req: request(event, true) }));
  await assert.rejects(
    provider.getPaymentEvent({ req: request({ ...event, mode: 'prod' }) })
  );
  const checkout = await provider.createPayment({
    order: {
      orderNo: f.id,
      customer: { id: f.id, email: 'fixture@example.invalid' },
      productId: 'PROD_fixture',
      price: { amount: 999, currency: 'usd' },
      type: PaymentType.SUBSCRIPTION,
      plan: { name: 'Fixture', interval: PaymentInterval.MONTH },
    },
  });
  assert.match(checkout.checkoutInfo.checkoutUrl, /#token=/);
  assert.doesNotMatch(
    JSON.stringify(checkout.checkoutResult),
    /token|checkoutUrl/
  );
  delete process.env.WAFFO_WEBHOOK_TEST_PUBLIC_KEY;
});

test('existing provider order claim precedes grant under actual database concurrency', async () => {
  const f = await fixture();
  await database
    .update(order)
    .set({ paymentProvider: 'paypal', paymentEnvironment: null })
    .where(eq(order.orderNo, f.id));
  const clients = Array.from({ length: 12 }, () => connect());
  try {
    const results = await Promise.allSettled(
      clients.map((c) =>
        retry(() =>
          updateOrderInTransaction({
            orderNo: f.id,
            updateOrder: {
              status: OrderStatus.PAID,
              transactionId: 'capture-fixture',
            },
            newCredit: {
              id: 'grant-' + Math.random(),
              userId: f.id,
              orderNo: f.id,
              transactionNo: 'untrusted-random-' + Math.random(),
              transactionType: 'grant',
              credits: 60,
              remainingCredits: 60,
              status: 'active',
            },
            database: drizzle(c),
          })
        )
      )
    );
    for (const result of results)
      if (result.status === 'rejected') throw result.reason;
  } finally {
    clients.forEach((c) => c.close());
  }
  assert.equal((await read(f.id)).status, 'paid');
  assert.equal((await grants(f.id)).length, 1);
});

test('payment before period rollover is held then granted once; stale status cannot undo cancellation', async () => {
  const f = await fixture(true);
  await settleWaffoSession(f.session, database);
  const snapshot = f.session.waffo!.snapshot;
  const rollover = new Date(snapshot.currentPeriodEnd!);
  snapshot.payments.push({
    ...structuredClone(snapshot.payments[0]),
    id: 'PAY_ahead_' + f.id,
    createdAt: rollover.toISOString(),
  });
  await settleWaffoSession(f.session, database);
  assert.equal((await grants(f.id)).length, 1);
  const nextEnd = new Date(rollover);
  nextEnd.setUTCMonth(nextEnd.getUTCMonth() + 1);
  snapshot.currentPeriodStart = rollover.toISOString();
  snapshot.currentPeriodEnd = nextEnd.toISOString();
  snapshot.updatedAt = new Date(
    Date.parse(snapshot.updatedAt) + 1000
  ).toISOString();
  await settleWaffoSession(f.session, database);
  await settleWaffoSession(f.session, database);
  assert.equal((await grants(f.id)).length, 2);
  const stale = structuredClone(f.session);
  snapshot.status = 'canceling';
  snapshot.updatedAt = new Date(
    Date.parse(snapshot.updatedAt) + 1000
  ).toISOString();
  await settleWaffoSession(f.session, database);
  await settleWaffoSession(stale, database);
  const [sub] = await database
    .select()
    .from(subscription)
    .where(eq(subscription.userId, f.id));
  assert.equal(sub.status, 'pending_cancel');
});

test('stale partial refund snapshot cannot downgrade a full refund or add back credits', async () => {
  const f = await fixture();
  await settleWaffoSession(f.session, database);
  const payment = f.session.waffo!.snapshot.payments[0];
  payment.refunds = [
    {
      id: 'REF_part_' + f.id,
      status: 'succeeded',
      pspAmountDetails: { amount: '1.00', currency: 'USD' },
    },
  ];
  await settleWaffoSession(f.session, database);
  const stale = structuredClone(f.session);
  payment.refunds.push({
    id: 'REF_remaining_' + f.id,
    status: 'succeeded',
    pspAmountDetails: { amount: '9.99', currency: 'USD' },
  });
  await settleWaffoSession(f.session, database);
  await settleWaffoSession(stale, database);
  assert.equal((await read(f.id)).status, 'refunded');
  assert.equal(
    (await grants(f.id)).filter((r) => r.transactionType === 'consume').length,
    1
  );
});

test('PayPal stays independently selectable when Waffo is default, disabled, or misconfigured', async () => {
  const { getPaymentServiceWithConfigs } = await import(
    '@/shared/services/payment'
  );
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const originalKey = process.env.WAFFO_PRIVATE_KEY;
  const originalEnv = process.env.VERCEL_ENV;
  delete process.env.VERCEL_ENV;
  const configs = {
    default_payment_provider: 'waffo',
    paypal_enabled: 'true',
    paypal_client_id: 'synthetic-client',
    paypal_client_secret: 'synthetic-secret',
    paypal_webhook_id: 'WH_fixture',
    paypal_environment: 'production',
    waffo_enabled: 'true',
    waffo_environment: 'test',
    waffo_merchant_id: 'MER_0123456789ABCDEFGHIJKL',
    waffo_store_id: 'STO_fixture',
  };
  try {
    process.env.WAFFO_PRIVATE_KEY = privateKey
      .export({ type: 'pkcs8', format: 'pem' })
      .toString();
    const manager = getPaymentServiceWithConfigs(configs);
    assert.equal(manager.getDefaultProvider()?.name, 'waffo');
    assert.equal(manager.getProvider('paypal')?.name, 'paypal');
    assert.equal(manager.getProvider('unknown'), undefined);
    assert.equal(
      getPaymentServiceWithConfigs({
        ...configs,
        waffo_enabled: 'false',
      }).getProvider('paypal')?.name,
      'paypal'
    );
    process.env.WAFFO_PRIVATE_KEY = 'synthetic-invalid-key';
    const misconfigured = getPaymentServiceWithConfigs(configs);
    assert.equal(misconfigured.getProvider('paypal')?.name, 'paypal');
    assert.equal(misconfigured.getProvider('waffo'), undefined);
    assert.equal(configs.paypal_enabled, 'true');
  } finally {
    if (originalKey === undefined) delete process.env.WAFFO_PRIVATE_KEY;
    else process.env.WAFFO_PRIVATE_KEY = originalKey;
    if (originalEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = originalEnv;
  }
});

test('PayPal single-image and all five credit packs verify, settle and grant exactly once', async () => {
  const { envConfigs } = await import('@/config');
  const { getPaymentServiceWithConfigs, handleCheckoutSuccess } = await import(
    '@/shared/services/payment'
  );
  const originalUrl = envConfigs.database_url;
  const originalFetch = globalThis.fetch;
  envConfigs.database_url = url;
  const manager = getPaymentServiceWithConfigs({
    default_payment_provider: 'waffo',
    paypal_enabled: 'true',
    paypal_client_id: 'synthetic-client',
    paypal_client_secret: 'synthetic-secret',
    paypal_webhook_id: 'WH_fixture',
    paypal_environment: 'production',
  });
  const paypal = manager.getProvider('paypal')!;
  let current: any;
  let captured = false;
  let verifyStatus = 'SUCCESS';
  const calls: string[] = [];
  // No live network: exercise the actual PayPal adapter against deterministic HTTP responses.
  globalThis.fetch = async (input, init) => {
    const requestUrl = input instanceof Request ? input.url : String(input);
    const endpoint = new URL(requestUrl).pathname;
    if (
      !url.startsWith('file:') &&
      new URL(requestUrl).hostname === new URL(url).hostname
    )
      return originalFetch(input, init);
    assert.equal(new URL(requestUrl).hostname, 'api-m.paypal.com');
    calls.push(`${init?.method || 'GET'} ${endpoint}`);
    if (endpoint === '/v1/oauth2/token')
      return Response.json({
        access_token: 'synthetic-access-token',
        expires_in: 3600,
      });
    if (endpoint === '/v1/notifications/verify-webhook-signature') {
      const payload = JSON.parse(String(init?.body));
      assert.equal(payload.webhook_id, 'WH_fixture');
      assert.equal(payload.webhook_event.resource.id, current.capture.id);
      return Response.json({ verification_status: verifyStatus });
    }
    if (endpoint === '/v2/checkout/orders' && init?.method === 'POST') {
      const payload = JSON.parse(String(init.body));
      assert.equal(payload.purchase_units[0].amount.value, current.amount);
      assert.deepEqual(JSON.parse(payload.purchase_units[0].custom_id), {
        order_no: current.id,
        user_id: current.id,
      });
      return Response.json({
        id: current.providerId,
        links: [
          {
            rel: 'approve',
            href:
              'https://www.paypal.com/checkoutnow?token=' + current.providerId,
          },
        ],
      });
    }
    if (endpoint.endsWith('/capture')) captured = true;
    if (endpoint.startsWith('/v2/checkout/orders/'))
      return Response.json({
        id: current.providerId,
        status: captured ? 'COMPLETED' : 'APPROVED',
        purchase_units: [
          {
            custom_id: JSON.stringify({
              order_no: current.id,
              user_id: current.id,
            }),
            amount: { value: current.amount, currency_code: 'USD' },
            payments: captured ? { captures: [current.capture] } : undefined,
          },
        ],
      });
    if (endpoint === '/v2/payments/captures/' + current.capture.id)
      return Response.json(current.capture);
    throw new Error('Unexpected provider network request: ' + endpoint);
  };
  try {
    const catalog = JSON.parse(
      await readFile(
        path.join(
          process.cwd(),
          'src/config/locale/messages/en/pages/pricing.json'
        ),
        'utf8'
      )
    );
    const packs = catalog.page.sections.pricing.items;
    for (const [productId, amount, credits] of [
      ['single-image', 50, 0],
      ['credits-20', 299, 20],
      ['credits-60', 699, 80],
      ['credits-150', 1499, 300],
      ['credits-900', 3999, 900],
      ['credits-2400', 9999, 2400],
    ] as const) {
      const pack = packs.find((p: any) => p.product_id === productId);
      assert.equal(pack.amount, amount);
      assert.equal(pack.credits, credits);
      assert.ok(
        !pack.payment_providers?.length ||
          pack.payment_providers.includes('paypal')
      );
      const f = await fixture();
      await database
        .update(order)
        .set({
          paymentProvider: 'paypal',
          paymentEnvironment: null,
          paymentStoreId: null,
          paymentProductId: null,
          productId,
          checkoutInfo: JSON.stringify(
            productId === 'single-image' ? { imageTaskId: `image-${f.id}` } : {}
          ),
          amount,
          creditsAmount: credits,
          paymentSessionId: 'PP_' + f.id,
        })
        .where(eq(order.orderNo, f.id));
      current = {
        id: f.id,
        providerId: 'PP_' + f.id,
        amount: (amount / 100).toFixed(2),
      };
      current.capture = {
        id: 'CAP_' + f.id,
        status: 'COMPLETED',
        amount: { value: current.amount, currency_code: 'USD' },
        create_time: new Date().toISOString(),
        supplementary_data: { related_ids: { order_id: current.providerId } },
      };
      captured = false;
      const checkout = await manager.createPayment({
        provider: 'paypal',
        order: {
          orderNo: f.id,
          type: PaymentType.ONE_TIME,
          price: { amount, currency: 'usd' },
          metadata: { order_no: f.id, user_id: f.id },
        },
      });
      assert.equal(checkout.provider, 'paypal');
      assert.match(checkout.checkoutInfo.checkoutUrl, /paypal\.com/);
      current.capture.status = 'PENDING';
      const pendingCapture = await manager.getPaymentSession({
        provider: 'paypal',
        sessionId: current.providerId,
      });
      await handleCheckoutSuccess({
        order: await read(f.id),
        session: pendingCapture!,
      });
      assert.notEqual((await read(f.id)).status, 'paid');
      assert.equal((await grants(f.id)).length, 0);
      current.capture.status = 'COMPLETED';
      const callback = await manager.getPaymentSession({
        provider: 'paypal',
        sessionId: current.providerId,
      });
      assert.ok(captured);
      assert.equal(callback!.paymentInfo!.paymentAmount, amount);
      const event = {
        event_type: 'PAYMENT.CAPTURE.COMPLETED',
        resource: current.capture,
      };
      const request = (signed = true) =>
        new Request('https://example.invalid/api/payment/notify/paypal', {
          method: 'POST',
          body: JSON.stringify(event),
          headers: signed
            ? {
                'paypal-auth-algo': 'SHA256withRSA',
                'paypal-cert-url': 'https://api.paypal.com/fixture.pem',
                'paypal-transmission-id': 'fixture-transmission',
                'paypal-transmission-sig': 'synthetic-signature',
                'paypal-transmission-time': new Date().toISOString(),
              }
            : {},
        });
      const verified = await manager.getPaymentEvent({
        provider: 'paypal',
        req: request(),
      });
      assert.equal(verified.paymentSession!.metadata.order_no, f.id);
      const local = await read(f.id);
      await handleCheckoutSuccess({ order: local, session: callback! });
      await handleCheckoutSuccess({
        order: local,
        session: verified.paymentSession!,
      });
      assert.equal((await read(f.id)).status, 'paid');
      const rows = await grants(f.id);
      assert.equal(rows.length, credits ? 1 : 0);
      if (credits) assert.equal(rows[0].remainingCredits, credits);
      if (!credits) {
        const { hasImageDownloadAccess, hasSuccessfulPurchase } = await import(
          '@/shared/services/purchase-access'
        );
        assert.equal(await hasImageDownloadAccess(f.id, `image-${f.id}`), true);
        assert.equal(await hasImageDownloadAccess(f.id, 'other-image'), false);
        assert.equal(await hasSuccessfulPurchase(f.id), false);
      }
      const invoice = await paypal.getPaymentInvoice!({
        invoiceId: current.capture.id,
      });
      assert.equal(Math.round(invoice.amount!), amount);
      verifyStatus = 'FAILURE';
      await assert.rejects(
        manager.getPaymentEvent({ provider: 'paypal', req: request() }),
        /Invalid webhook signature/
      );
      verifyStatus = 'SUCCESS';
      await assert.rejects(
        manager.getPaymentEvent({ provider: 'paypal', req: request(false) }),
        /Missing webhook signature/
      );
    }
    assert.equal(
      calls.filter((c) => c === 'POST /v2/checkout/orders').length,
      6
    );
    assert.equal(calls.filter((c) => c.endsWith('/capture')).length, 6);
    assert.ok(calls.every((c) => !c.includes('/billing/subscriptions')));
  } finally {
    globalThis.fetch = originalFetch;
    envConfigs.database_url = originalUrl;
  }
});

test('cancellation response cannot regress a terminal webhook or renewed period across 12 database connections', async () => {
  const f = await fixture(true);
  await retry(() => settleWaffoSession(f.session, database));
  const initial = (
    await database
      .select()
      .from(subscription)
      .where(eq(subscription.userId, f.id))
  )[0];
  const staleCancel = structuredClone(f.session);
  staleCancel.waffo!.snapshot.status = 'canceling';
  staleCancel.waffo!.snapshot.updatedAt = new Date(
    Date.parse(f.session.waffo!.snapshot.updatedAt) + 1000
  ).toISOString();
  const renewed = structuredClone(f.session);
  const r = renewed.waffo!.snapshot;
  r.currentPeriodStart = r.currentPeriodEnd;
  const end = new Date(r.currentPeriodEnd!);
  end.setUTCMonth(end.getUTCMonth() + 1);
  r.currentPeriodEnd = end.toISOString();
  r.updatedAt = new Date(Date.parse(r.updatedAt) + 2000).toISOString();
  r.payments.push({
    ...structuredClone(r.payments[0]),
    id: 'PAY_cancel_race_' + f.id,
    createdAt: r.currentPeriodStart!,
  });
  const final = structuredClone(renewed);
  final.waffo!.snapshot.status = 'canceled';
  final.waffo!.snapshot.updatedAt = new Date(
    Date.parse(r.updatedAt) + 1000
  ).toISOString();
  let release!: () => void;
  let ready!: () => void;
  const remotePending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const allStarted = new Promise<void>((resolve) => {
    ready = resolve;
  });
  let calls = 0;
  const provider = {
    name: 'waffo',
    configs: { environment: 'test', storeId: 'STO_fixture' },
    cancelSubscription: async () => {
      if (++calls === 6) ready();
      await remotePending;
      return {
        provider: 'waffo',
        subscriptionId: initial.subscriptionId,
        metadata: { cancellationStatus: 'pending_cancel' },
      };
    },
    getPaymentSession: async ({ sessionId }: { sessionId: string }) => {
      assert.equal(sessionId, f.id);
      return staleCancel;
    },
  } as unknown as PaymentProvider;
  const clients = Array.from({ length: 12 }, () => connect());
  try {
    const cancellations = clients
      .slice(0, 6)
      .map((c) =>
        retry(() =>
          cancelWaffoSubscription(
            { subscriptionNo: initial.subscriptionNo, userId: f.id, provider },
            drizzle(c)
          )
        )
      );
    const allCancellations = Promise.all(cancellations);
    // Surface a remote read failure before waiting for six commands to start.
    await Promise.race([allStarted, allCancellations]);
    await Promise.all(
      clients
        .slice(6)
        .map((c, i) =>
          retry(() => settleWaffoSession(i % 2 ? renewed : final, drizzle(c)))
        )
    );
    release();
    const results = (await allCancellations) as any[];
    for (const sub of results) {
      assert.equal(sub.status, 'canceled');
      assert.equal(+sub.currentPeriodEnd, +end);
      assert.equal(+sub.currentPeriodStart, Date.parse(r.currentPeriodStart!));
      assert.equal(
        JSON.parse(sub.subscriptionResult).observedAt,
        final.waffo!.snapshot.updatedAt
      );
    }
    const again = await cancelWaffoSubscription(
      { subscriptionNo: initial.subscriptionNo, userId: f.id, provider },
      database
    );
    assert.equal(again.status, 'canceled');
    assert.equal(calls, 6); // Repeated completed cancellation does not call the remote command again.
    assert.equal(
      (await grants(f.id)).filter((g) => g.transactionType === 'grant').length,
      2
    );
  } finally {
    release();
    clients.forEach((c) => c.close());
  }
});

test('versioned cancellation preserves renewed dates; equal timestamps prefer cancellation and stale terminal events keep the reservation', async () => {
  const f = await fixture(true);
  await settleWaffoSession(f.session, database);
  const initial = structuredClone(f.session);
  const renewed = structuredClone(f.session);
  const r = renewed.waffo!.snapshot;
  r.currentPeriodStart = r.currentPeriodEnd;
  const end = new Date(r.currentPeriodEnd!);
  end.setUTCMonth(end.getUTCMonth() + 1);
  r.currentPeriodEnd = end.toISOString();
  r.updatedAt = new Date(Date.parse(r.updatedAt) + 2000).toISOString();
  await settleWaffoSession(renewed, database);
  const staleTerminal = structuredClone(initial);
  staleTerminal.waffo!.snapshot.status = 'expired';
  staleTerminal.waffo!.snapshot.currentPeriodEnd = new Date(
    Date.now() - 1000
  ).toISOString();
  await settleWaffoSession(staleTerminal, database);
  assert.equal(
    (
      await database
        .select()
        .from(paymentSubscriptionSlot)
        .where(eq(paymentSubscriptionSlot.userId, f.id))
    ).length,
    1
  );
  const cancel = structuredClone(initial);
  cancel.waffo!.snapshot.status = 'canceling';
  cancel.waffo!.snapshot.updatedAt = new Date(
    Date.parse(r.updatedAt) + 1000
  ).toISOString();
  await settleWaffoSession(cancel, database);
  const get = async () =>
    (
      await database
        .select()
        .from(subscription)
        .where(eq(subscription.userId, f.id))
    )[0];
  assert.equal((await get()).status, 'pending_cancel');
  assert.equal(+(await get()).currentPeriodEnd!, +end);
  r.updatedAt = new Date(Date.parse(r.updatedAt) + 2000).toISOString();
  await settleWaffoSession(renewed, database);
  assert.equal((await get()).status, 'pending_cancel');
  const terminal = structuredClone(renewed);
  terminal.waffo!.snapshot.status = 'canceled'; // Same provider timestamp, terminal wins.
  await settleWaffoSession(terminal, database);
  await settleWaffoSession(renewed, database);
  assert.equal((await get()).status, 'canceled');
  assert.equal(+(await get()).currentPeriodEnd!, +end);
});

test('billing cancellation checks ownership and cannot persist an unversioned or lagging command response', async () => {
  const f = await fixture(true);
  await settleWaffoSession(f.session, database);
  const initial = (
    await database
      .select()
      .from(subscription)
      .where(eq(subscription.userId, f.id))
  )[0];
  let calls = 0;
  const provider = {
    name: 'waffo',
    configs: { environment: 'test', storeId: 'STO_fixture' },
    cancelSubscription: async () => {
      calls++;
      return {
        provider: 'waffo',
        subscriptionId: initial.subscriptionId,
        metadata: { cancellationStatus: 'pending_cancel' },
      };
    },
    getPaymentSession: async () => f.session,
  } as unknown as PaymentProvider;
  await assert.rejects(
    cancelWaffoSubscription(
      {
        subscriptionNo: initial.subscriptionNo,
        userId: 'wrong-owner',
        provider,
      },
      database
    ),
    /not found/
  );
  assert.equal(calls, 0);
  await assert.rejects(
    cancelWaffoSubscription(
      {
        subscriptionNo: initial.subscriptionNo,
        userId: f.id,
        provider: {
          ...provider,
          configs: { environment: 'prod', storeId: 'STO_fixture' },
        },
      },
      database
    ),
    /scope mismatch/
  );
  assert.equal(calls, 0);
  await assert.rejects(
    cancelWaffoSubscription(
      { subscriptionNo: initial.subscriptionNo, userId: f.id, provider },
      database
    ),
    /awaiting reconciliation/
  );
  let current = (
    await database
      .select()
      .from(subscription)
      .where(eq(subscription.id, initial.id))
  )[0];
  assert.equal(current.status, 'active');
  assert.equal(current.subscriptionResult, initial.subscriptionResult);
  f.session.waffo!.snapshot.status = 'canceling';
  f.session.waffo!.snapshot.updatedAt = '';
  await assert.rejects(
    cancelWaffoSubscription(
      { subscriptionNo: initial.subscriptionNo, userId: f.id, provider },
      database
    ),
    /date missing/
  );
  current = (
    await database
      .select()
      .from(subscription)
      .where(eq(subscription.id, initial.id))
  )[0];
  assert.equal(current.status, 'active');
  f.session.waffo!.snapshot.updatedAt = new Date(
    Date.parse(
      initial.subscriptionResult
        ? JSON.parse(initial.subscriptionResult).observedAt
        : ''
    ) + 1000
  ).toISOString();
  const confirmed = await cancelWaffoSubscription(
    { subscriptionNo: initial.subscriptionNo, userId: f.id, provider },
    database
  );
  assert.equal(confirmed.status, 'pending_cancel');
  const beforeRepeat = calls;
  const repeated = await cancelWaffoSubscription(
    { subscriptionNo: initial.subscriptionNo, userId: f.id, provider },
    database
  );
  assert.equal(repeated.status, 'pending_cancel');
  assert.equal(calls, beforeRepeat);
});

test('past-due billing cancellation uses the provider idempotency key and never grants additional credits', async () => {
  const f = await fixture(true);
  f.session.waffo!.snapshot.status = 'past_due';
  await settleWaffoSession(f.session, database);
  const initial = (
    await database
      .select()
      .from(subscription)
      .where(eq(subscription.userId, f.id))
  )[0];
  assert.equal(initial.status, 'past_due');
  const keys: string[] = [];
  const sdk = {
    orders: {
      cancelSubscription: async (params: any, options: any) => {
        assert.equal(params.orderId, initial.subscriptionId);
        keys.push(options.idempotencyKey);
        f.session.waffo!.snapshot.status = 'canceling';
        f.session.waffo!.snapshot.updatedAt = new Date(
          Date.parse(f.session.waffo!.snapshot.updatedAt) + 1000
        ).toISOString();
        return { orderId: params.orderId, status: 'canceling' };
      },
    },
    graphql: {
      query: async ({ variables }: any) => {
        assert.equal(variables.ref, f.id);
        assert.equal(variables.store, 'STO_fixture');
        return {
          data: {
            onetimeOrders: [],
            subscriptionOrders: [f.session.waffo!.snapshot],
          },
        };
      },
    },
  };
  const provider = new WaffoProvider(
    {
      environment: 'test',
      merchantId: 'MER_fixture',
      storeId: 'STO_fixture',
      enabled: false,
    },
    sdk as any
  );
  // An uncertain retry of the remote operation uses the identical idempotency key.
  await provider.cancelSubscription({ subscriptionId: initial.subscriptionId });
  const updated = await cancelWaffoSubscription(
    { subscriptionNo: initial.subscriptionNo, userId: f.id, provider },
    database
  );
  assert.equal(updated.status, 'pending_cancel');
  assert.equal(+updated.currentPeriodEnd!, +f.end);
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
  assert.equal((await grants(f.id)).length, 1);
});

test('a delayed paid renewal extends a terminal subscription period without reviving its state or watermark', async () => {
  const f = await fixture(true);
  await settleWaffoSession(f.session, database);
  const final = structuredClone(f.session);
  final.waffo!.snapshot.status = 'canceled';
  final.waffo!.snapshot.updatedAt = new Date(
    Date.parse(final.waffo!.snapshot.updatedAt) + 3000
  ).toISOString();
  await settleWaffoSession(final, database);
  const renewal = structuredClone(f.session);
  const r = renewal.waffo!.snapshot;
  r.currentPeriodStart = r.currentPeriodEnd;
  const end = new Date(r.currentPeriodEnd!);
  end.setUTCMonth(end.getUTCMonth() + 1);
  r.currentPeriodEnd = end.toISOString();
  r.updatedAt = new Date(Date.parse(r.updatedAt) + 2000).toISOString();
  r.payments.push({
    ...structuredClone(r.payments[0]),
    id: 'PAY_delayed_final_' + f.id,
    createdAt: r.currentPeriodStart!,
  });
  await settleWaffoSession(renewal, database);
  await settleWaffoSession(final, database);
  const current = (
    await database
      .select()
      .from(subscription)
      .where(eq(subscription.userId, f.id))
  )[0];
  assert.equal(current.status, 'canceled');
  assert.equal(+current.currentPeriodEnd!, +end);
  assert.equal(+current.canceledEndAt!, +end);
  assert.equal(
    JSON.parse(current.subscriptionResult!).observedAt,
    final.waffo!.snapshot.updatedAt
  );
  assert.equal((await grants(f.id)).length, 2);
});

async function checkoutResumeFixture(recurring = false) {
  const f = await fixture(recurring);
  const paid = structuredClone(f.session);
  f.session.waffo!.snapshot.status = 'pending';
  f.session.waffo!.snapshot.payments = [];
  const sessionId = 'original-session-' + f.id;
  const expiry = new Date(Date.now() + 45 * 60 * 1000).toISOString();
  const callbackUrl = 'https://example.invalid/payment/result?order_no=' + f.id;
  await database
    .update(order)
    .set({
      status: 'created',
      userEmail: f.id + '@example.invalid',
      callbackUrl,
      paymentSessionId: sessionId,
      checkoutResult: JSON.stringify({ sessionId, expiresAt: expiry }),
    })
    .where(eq(order.orderNo, f.id));
  const state = {
    snapshotVisible: true,
    sessionId,
    expiry,
    beforeQuery: async () => {},
    calls: [] as { params: any; key: string }[],
  };
  const sdk = {
    graphql: {
      query: async ({ query }: { query: string }) => {
        await state.beforeQuery();
        return query.includes('onetimeOrders(')
          ? {
              data: {
                onetimeOrders:
                  state.snapshotVisible && !recurring
                    ? [f.session.waffo!.snapshot]
                    : [],
                subscriptionOrders:
                  state.snapshotVisible && recurring
                    ? [f.session.waffo!.snapshot]
                    : [],
              },
            }
          : {
              data: {
                [recurring ? 'subscriptionProduct' : 'onetimeProduct']: {
                  id: 'PROD_fixture',
                  store: { id: 'STO_fixture' },
                  status: 'active',
                  billingPeriod: 'monthly',
                  prices: [{ currency: 'USD', priceInfo: { amount: '9.99' } }],
                },
              },
            };
      },
    },
    checkout: {
      authenticated: {
        create: async (params: any, options: any) => {
          state.calls.push({ params, key: options.idempotencyKey });
          return {
            sessionId: state.sessionId,
            expiresAt: state.expiry,
            checkoutUrl:
              'https://checkout.example.invalid/' +
              state.sessionId +
              '#token=fresh-synthetic-token',
            token: 'fresh-synthetic-token',
          };
        },
      },
    },
  };
  const provider = new WaffoProvider(
    {
      environment: 'test',
      storeId: 'STO_fixture',
      merchantId: 'MER_fixture',
      enabled: true,
    },
    sdk as any
  );
  const resume = () =>
    resumeWaffoCheckout({ orderNo: f.id, userId: f.id, provider }, database);
  return { f, paid, state, provider, resume, sessionId, callbackUrl };
}

async function expiredEmptyCheckout() {
  const x = await checkoutResumeFixture();
  x.state.snapshotVisible = false;
  await database
    .update(order)
    .set({
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      status: 'manual_review',
      paymentResult: JSON.stringify({
        reason: 'checkout_resume_not_supported',
      }),
      checkoutResult: JSON.stringify({
        sessionId: x.sessionId,
        expiresAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      }),
    })
    .where(eq(order.orderNo, x.f.id));
  return x;
}

test('verified expired empty checkout releases its reservation without changing credits; late payment remains idempotent', async () => {
  const x = await expiredEmptyCheckout();
  assert.equal((await x.resume()).kind, 'retry');
  assert.equal((await read(x.f.id)).status, 'failed');
  assert.equal((await grants(x.f.id)).length, 0);
  assert.equal(
    (
      await database
        .select()
        .from(paymentCheckoutSlot)
        .where(eq(paymentCheckoutSlot.orderNo, x.f.id))
    ).length,
    0
  );
  assert.equal((await x.resume()).kind, 'result');
  const old = await read(x.f.id);
  const replacement = {
    ...old,
    id: x.f.id + '-new',
    orderNo: x.f.id + '-new',
    status: 'pending',
    paymentSessionId: null,
    checkoutResult: null,
    paymentResult: null,
  };
  await reserveWaffoOrder(replacement, database);
  await settleWaffoSession(x.paid, database);
  await settleWaffoSession(x.paid, database);
  assert.equal((await grants(x.f.id)).length, 1);
  assert.equal((await read(x.f.id)).status, 'paid');
  assert.equal(
    (
      await database
        .select()
        .from(paymentCheckoutSlot)
        .where(eq(paymentCheckoutSlot.orderNo, replacement.orderNo))
    ).length,
    1
  );
});

test('expired checkout never unlocks unknown expiry, wrong receipt, financial reviews, or a visible provider order', async () => {
  for (const reason of [
    'missing',
    'invalid',
    'wrong-session',
    'grace',
    'financial-review',
    'visible',
    'processing',
  ]) {
    const x = await expiredEmptyCheckout();
    if (reason === 'visible' || reason === 'processing') {
      x.state.snapshotVisible = true;
      if (reason === 'processing') {
        const p = structuredClone(x.paid.waffo!.snapshot.payments[0]);
        p.status = 'processing';
        x.f.session.waffo!.snapshot.payments = [p];
      }
    } else if (reason === 'financial-review') {
      await database
        .update(order)
        .set({ paymentResult: JSON.stringify({ reason: 'money_mismatch' }) })
        .where(eq(order.orderNo, x.f.id));
    } else {
      await database
        .update(order)
        .set({
          checkoutResult:
            reason === 'missing'
              ? null
              : JSON.stringify({
                  sessionId:
                    reason === 'wrong-session' ? 'another' : x.sessionId,
                  expiresAt:
                    reason === 'invalid'
                      ? 'invalid'
                      : new Date(
                          Date.now() - (reason === 'grace' ? 1000 : 600000)
                        ).toISOString(),
                }),
        })
        .where(eq(order.orderNo, x.f.id));
    }
    assert.equal((await x.resume()).kind, 'manual_review', reason);
    assert.equal((await grants(x.f.id)).length, 0);
    assert.equal(
      (
        await database
          .select()
          .from(paymentCheckoutSlot)
          .where(eq(paymentCheckoutSlot.orderNo, x.f.id))
      ).length,
      1,
      reason
    );
  }
});

test('expired checkout preserves reservations on provider failure and never overwrites a racing successful payment', async () => {
  const x = await expiredEmptyCheckout();
  x.state.beforeQuery = async () => {
    throw new Error('provider unavailable');
  };
  await assert.rejects(x.resume(), /provider unavailable/);
  assert.equal((await read(x.f.id)).status, 'manual_review');
  x.state.beforeQuery = () => settleWaffoSession(x.paid, database);
  assert.equal((await x.resume()).kind, 'result');
  assert.equal((await read(x.f.id)).status, 'paid');
  assert.equal((await grants(x.f.id)).length, 1);
});

test('concurrent expired-checkout recovery releases exactly once across independent connections', async () => {
  const x = await expiredEmptyCheckout();
  const clients = Array.from({ length: 12 }, () => connect());
  try {
    const outcomes = await Promise.all(
      clients.map((c) =>
        retry(() =>
          resumeWaffoCheckout(
            { orderNo: x.f.id, userId: x.f.id, provider: x.provider },
            drizzle(c)
          )
        )
      )
    );
    assert.equal(outcomes.filter((x) => x.kind === 'retry').length, 1);
    assert.equal((await grants(x.f.id)).length, 0);
    assert.equal((await read(x.f.id)).status, 'failed');
  } finally {
    clients.forEach((c) => c.close());
  }
});

test('checkout retry reconciles unresolved orders without replaying an unverified cached session', async () => {
  for (const status of ['pending', 'unpaid', 'monthly-pending', 'declined']) {
    const x = await checkoutResumeFixture(status === 'monthly-pending');
    x.f.session.waffo!.snapshot.status =
      status === 'unpaid' ? 'unpaid' : 'pending';
    if (status === 'monthly-pending') {
      delete x.f.session.waffo!.snapshot.currentPeriodStart;
      delete x.f.session.waffo!.snapshot.currentPeriodEnd;
    }
    if (status === 'declined') {
      const payment = structuredClone(x.paid.waffo!.snapshot.payments[0]);
      payment.status = 'failed';
      x.f.session.waffo!.snapshot.payments = [payment];
    }
    // Future expiresAt and a known session ID cannot prove cashier liveness.
    assert.ok(Date.parse(x.state.expiry) > Date.now());
    for (let i = 0; i < 2; i++) {
      const resumed = await x.resume();
      assert.equal(resumed.kind, 'manual_review');
      assert.equal(resumed.checkoutInfo.checkoutUrl, x.callbackUrl);
      assert.match(resumed.message!, /awaiting reconciliation/);
    }
    assert.equal(x.state.calls.length, 0);
    const rows = await database
      .select()
      .from(order)
      .where(eq(order.userId, x.f.id));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].amount, 999);
    assert.equal(rows[0].status, 'manual_review');
    assert.equal(rows[0].paymentSessionId, x.sessionId);
    assert.equal(
      JSON.parse(rows[0].paymentResult!).reason,
      'checkout_resume_not_supported'
    );
    assert.ok(!JSON.stringify(rows).includes('fresh-synthetic-token'));
    assert.equal((await grants(x.f.id)).length, 0);
    assert.equal(
      (
        await database
          .select()
          .from(paymentCheckoutSlot)
          .where(eq(paymentCheckoutSlot.orderNo, x.f.id))
      ).length,
      1
    );
  }
});

test('checkout resume never reopens paid, refunded or definitively failed provider orders', async () => {
  for (const status of ['paid', 'refunded', 'failed', 'expired']) {
    const x = await checkoutResumeFixture();
    if (status === 'paid' || status === 'refunded') {
      Object.assign(x.f.session.waffo!.snapshot, x.paid.waffo!.snapshot);
      if (status === 'refunded')
        x.f.session.waffo!.snapshot.payments[0].refunds.push({
          id: 'REF_' + x.f.id,
          status: 'succeeded',
          pspAmountDetails: { amount: '10.99', currency: 'USD' },
        });
    } else x.f.session.waffo!.snapshot.status = status;
    const result = await x.resume();
    assert.equal(result.kind, 'result');
    assert.equal(x.state.calls.length, 0);
    assert.equal(
      (await read(x.f.id)).status,
      status === 'expired' ? 'failed' : status
    );
  }
});

test('checkout resume reports manual reconciliation after expiry and refuses refunds or uncertain payment states', async () => {
  for (const reason of ['age', 'session-expiry', 'refund', 'processing']) {
    const x = await checkoutResumeFixture();
    if (reason === 'age')
      await database
        .update(order)
        .set({ createdAt: new Date(Date.now() - 41 * 60 * 1000) })
        .where(eq(order.orderNo, x.f.id));
    if (reason === 'session-expiry')
      await database
        .update(order)
        .set({
          checkoutResult: JSON.stringify({
            expiresAt: new Date(Date.now() - 1000).toISOString(),
          }),
        })
        .where(eq(order.orderNo, x.f.id));
    if (reason === 'refund' || reason === 'processing') {
      const payment = structuredClone(x.paid.waffo!.snapshot.payments[0]);
      payment.status = reason === 'processing' ? 'processing' : 'failed';
      if (reason === 'refund')
        payment.refunds = [{ id: 'REF_' + x.f.id, status: 'pending' }];
      x.f.session.waffo!.snapshot.payments = [payment];
    }
    const resumed = await x.resume();
    assert.equal(resumed.kind, 'manual_review');
    assert.match(resumed.message!, /awaiting reconciliation/);
    assert.equal(x.state.calls.length, 0);
    assert.equal((await read(x.f.id)).status, 'manual_review');
    assert.equal(
      (
        await database
          .select()
          .from(paymentCheckoutSlot)
          .where(eq(paymentCheckoutSlot.orderNo, x.f.id))
      ).length,
      1
    );
  }
});

test('checkout retry protects a racing successful payment from review and expired polling writes', async () => {
  const x = await checkoutResumeFixture();
  const stale = await read(x.f.id);
  x.state.beforeQuery = () => settleWaffoSession(x.paid, database);
  const resumed = await x.resume();
  assert.equal(resumed.kind, 'result');
  assert.equal(resumed.checkoutInfo.checkoutUrl, x.callbackUrl);
  assert.equal((await read(x.f.id)).status, 'paid');
  await markExpiredWaffoCheckoutForReview(
    stale,
    database,
    Date.now() + 41 * 60 * 1000
  );
  assert.equal((await read(x.f.id)).status, 'paid');
  assert.equal((await grants(x.f.id)).length, 1);
});

test('checkout retry rejects wrong ownership and treats missing provider orders as unresolved', async () => {
  for (const knownSession of [true, false]) {
    const x = await checkoutResumeFixture();
    await assert.rejects(
      resumeWaffoCheckout(
        { orderNo: x.f.id, userId: 'another-user', provider: x.provider },
        database
      ),
      /not found/
    );
    x.state.snapshotVisible = false;
    if (!knownSession)
      await database
        .update(order)
        .set({ paymentSessionId: null, checkoutResult: null })
        .where(eq(order.orderNo, x.f.id));
    const resumed = await x.resume();
    assert.equal(resumed.kind, 'manual_review');
    assert.equal(resumed.checkoutInfo.checkoutUrl, x.callbackUrl);
    assert.equal(x.state.calls.length, 0);
    assert.equal(
      (await database.select().from(order).where(eq(order.userId, x.f.id)))
        .length,
      1
    );
    assert.equal(
      (
        await database
          .select()
          .from(paymentCheckoutSlot)
          .where(eq(paymentCheckoutSlot.orderNo, x.f.id))
      ).length,
      1
    );
  }
});

test('checkout review still accepts an authoritative late payment exactly once', async () => {
  const x = await checkoutResumeFixture();
  assert.equal((await x.resume()).kind, 'manual_review');
  Object.assign(x.f.session.waffo!.snapshot, x.paid.waffo!.snapshot);
  for (let i = 0; i < 2; i++) assert.equal((await x.resume()).kind, 'result');
  assert.equal(x.state.calls.length, 0);
  assert.equal((await read(x.f.id)).status, 'paid');
  assert.equal((await grants(x.f.id)).length, 1);
  assert.equal(
    (
      await database
        .select()
        .from(paymentCheckoutSlot)
        .where(eq(paymentCheckoutSlot.orderNo, x.f.id))
    ).length,
    0
  );
});

// Verify every new period fixture through the actual SDK before entering the ledger.
async function signedPeriodSession(
  session: WaffoSession,
  event: any,
  tamper = false
) {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const previous = process.env.WAFFO_WEBHOOK_TEST_PUBLIC_KEY;
  process.env.WAFFO_WEBHOOK_TEST_PUBLIC_KEY = publicKey
    .export({ type: 'spki', format: 'pem' })
    .toString();
  try {
    const provider = new WaffoProvider(
      {
        environment: 'test',
        storeId: 'STO_fixture',
        merchantId: 'MER_fixture',
        enabled: true,
      },
      {
        graphql: {
          query: async () => ({
            data: {
              onetimeOrders: [],
              subscriptionOrders: [session.waffo!.snapshot],
            },
          }),
        },
      } as any
    );
    const raw = JSON.stringify(event);
    const time = Date.now();
    const signature = sign(
      'RSA-SHA256',
      Buffer.from(`${time}.${raw}`),
      privateKey
    ).toString('base64');
    const verified = await provider.getPaymentEvent({
      req: new Request('https://example.invalid/notify', {
        method: 'POST',
        headers: { 'x-waffo-signature': `t=${time},v1=${signature}` },
        body: raw + (tamper ? ' ' : ''),
      }),
    });
    return verified.paymentSession as WaffoSession;
  } finally {
    if (previous === undefined)
      delete process.env.WAFFO_WEBHOOK_TEST_PUBLIC_KEY;
    else process.env.WAFFO_WEBHOOK_TEST_PUBLIC_KEY = previous;
  }
}

async function observedRenewalFixture() {
  const { observedWaffoRenewal: raw } = await import(
    './fixtures/waffo-renewal'
  );
  const f = await fixture(true);
  const initial = f.session.waffo!.snapshot;
  initial.currentPeriodStart = raw.initial.start;
  initial.currentPeriodEnd = raw.initial.end;
  initial.updatedAt = raw.initial.paymentEventAt;
  initial.payments[0].createdAt = raw.initial.paidAt;
  initial.payments[0].snapshotAmountDetails = structuredClone(raw.amount);
  initial.payments[0].pspAmountDetails = {
    amount: raw.amount.total,
    currency: 'USD',
  };
  const renewed = structuredClone(f.session);
  const next = renewed.waffo!.snapshot;
  next.currentPeriodStart = raw.renewal.start;
  next.currentPeriodEnd = raw.renewal.end;
  next.updatedAt = raw.renewal.updatedAt;
  next.payments.push({
    ...structuredClone(initial.payments[0]),
    id: 'PAY_renew_' + f.id,
    createdAt: raw.renewal.paidAt,
  });
  const event = (kind: 'payment' | 'period', renewal = true) => {
    const period = renewal ? raw.renewal : raw.initial;
    const payment = next.payments[renewal ? 1 : 0];
    const type =
      kind === 'payment'
        ? 'subscription.payment_succeeded'
        : renewal
          ? 'subscription.renewed'
          : 'subscription.activated';
    return {
      // Actual provider payload IDs reuse the order ID across different state events.
      id: kind === 'payment' ? payment.id : initial.id,
      eventType: type,
      eventId:
        kind === 'payment'
          ? payment.id
          : renewal
            ? initial.id + '-renewed-2026-11-05'
            : initial.id,
      timestamp:
        kind === 'payment' ? period.paymentEventAt : period.periodEventAt,
      storeId: 'STO_fixture',
      storeName: 'Sanitized fixture',
      mode: 'test',
      data: {
        orderId: initial.id,
        orderMerchantExternalId: f.id,
        merchantProvidedBuyerIdentity: f.id,
        currency: 'USD',
        periodNumber: period.periodNumber,
        ...(kind === 'payment'
          ? {
              paymentId: payment.id,
              paymentStatus: 'succeeded',
              chargedAmount: raw.amount.total,
              listPrice: structuredClone(raw.amount),
            }
          : {
              orderStatus: 'active',
              billingPeriod: 'monthly',
              planPrice: structuredClone(raw.amount),
              currentPeriodStart: period.start.slice(0, 10),
              currentPeriodEnd: period.end.slice(0, 10),
            }),
      },
    };
  };
  const verified = (
    kind: 'payment' | 'period',
    renewal = true,
    snapshot = renewal ? renewed : f.session
  ) => signedPeriodSession(snapshot, event(kind, renewal));
  const receiptNo =
    'wr-' +
    paymentKey('waffo-payment', 'test', 'STO_fixture', next.payments[1].id);
  return { f, raw, renewed, event, verified, receiptNo };
}

test('real-shaped activated and renewed notifications sharing payload id never swallow each other', async () => {
  const x = await observedRenewalFixture();
  await settleWaffoSession(await x.verified('payment', false), database);
  await settleWaffoSession(await x.verified('period', false), database);
  await settleWaffoSession(await x.verified('period'), database);
  assert.equal((await grants(x.f.id)).length, 1);
  await settleWaffoSession(await x.verified('payment'), database);
  assert.equal((await grants(x.f.id)).length, 2);
  const rows = await database
    .select()
    .from(paymentEvent)
    .where(eq(paymentEvent.orderNo, x.f.id));
  assert.equal(rows.length, 4);
  assert.ok(
    rows.some((r) => JSON.parse(r.outcome).eventType === 'subscription.renewed')
  );
  assert.ok(
    rows.some(
      (r) => JSON.parse(r.outcome).eventType === 'subscription.activated'
    )
  );
});

test('early renewal joins signed period evidence in either order and grants once across duplicate connections', async () => {
  for (const sequence of [
    ['payment', 'period'],
    ['period', 'payment'],
  ] as const) {
    const x = await observedRenewalFixture();
    await settleWaffoSession(x.f.session, database);
    const messages = {
      payment: await x.verified('payment'),
      period: await x.verified('period'),
    };
    await settleWaffoSession(messages[sequence[0]], database);
    assert.equal((await grants(x.f.id)).length, 1);
    const clients = Array.from({ length: 12 }, () => connect());
    try {
      await Promise.all(
        clients.map((c, i) =>
          retry(() =>
            settleWaffoSession(
              messages[i % 2 ? sequence[0] : sequence[1]],
              drizzle(c)
            )
          )
        )
      );
    } finally {
      clients.forEach((c) => c.close());
    }
    assert.equal((await read(x.receiptNo)).status, 'paid');
    const credits = await grants(x.f.id);
    assert.equal(credits.length, 2);
    const renewal = credits.find((c) => c.orderNo === x.receiptNo)!;
    assert.equal(renewal.credits, 60);
    assert.equal(renewal.expiresAt!.toISOString(), x.raw.renewal.end);
  }
});

test('signed renewal evidence repairs only the original historical-period hold after upgrade', async () => {
  for (const reason of [
    'historical_period_requires_review',
    'partial_refund_requires_review',
    'consumed_credits_require_review',
    'checkout_resume_not_supported',
  ]) {
    const x = await observedRenewalFixture();
    await settleWaffoSession(x.f.session, database);
    await settleWaffoSession(x.renewed, database);
    assert.equal((await read(x.receiptNo)).status, 'manual_review');
    if (reason !== 'historical_period_requires_review')
      await database
        .update(order)
        .set({
          paymentResult: JSON.stringify({
            paymentId: x.renewed.waffo!.snapshot.payments[1].id,
            reason,
          }),
        })
        .where(eq(order.orderNo, x.receiptNo));
    // Legacy event markers must not swallow the new evidence-bearing events.
    await database.insert(paymentEvent).values({
      id: paymentKey(
        'waffo-event',
        'test',
        'STO_fixture',
        x.event('period').id
      ),
      provider: 'waffo',
      environment: 'test',
      eventId: x.event('period').id,
      orderNo: x.f.id,
      outcome: 'processed:subscription.activated',
    });
    await settleWaffoSession(await x.verified('payment'), database);
    await settleWaffoSession(await x.verified('period'), database);
    assert.equal(
      (await read(x.receiptNo)).status,
      reason === 'historical_period_requires_review' ? 'paid' : 'manual_review'
    );
    assert.equal(
      (await grants(x.f.id)).length,
      reason === 'historical_period_requires_review' ? 2 : 1
    );
  }
});

test('date-only period evidence waits for the matching precise snapshot and survives later period advances', async () => {
  const x = await observedRenewalFixture();
  await settleWaffoSession(x.f.session, database);
  const lagging = structuredClone(x.renewed);
  lagging.waffo!.snapshot.currentPeriodStart = x.raw.initial.start;
  lagging.waffo!.snapshot.currentPeriodEnd = x.raw.initial.end;
  await settleWaffoSession(
    await x.verified('payment', true, lagging),
    database
  );
  await settleWaffoSession(await x.verified('period', true, lagging), database);
  assert.equal((await grants(x.f.id)).length, 1);
  await settleWaffoSession(x.renewed, database);
  assert.equal((await grants(x.f.id)).length, 2);
  assert.equal(
    (await grants(x.f.id))
      .find((c) => c.orderNo === x.receiptNo)!
      .expiresAt!.toISOString(),
    x.raw.renewal.end
  );
  const later = structuredClone(x.renewed);
  later.waffo!.snapshot.currentPeriodStart = '2026-12-05T17:35:18.000Z';
  later.waffo!.snapshot.currentPeriodEnd = '2027-01-05T17:35:18.000Z';
  later.waffo!.snapshot.updatedAt = '2026-12-05T17:35:20.000Z';
  await settleWaffoSession(later, database);
  assert.equal((await grants(x.f.id)).length, 2);
  assert.equal(
    (await grants(x.f.id))
      .find((c) => c.orderNo === x.receiptNo)!
      .expiresAt!.toISOString(),
    x.raw.renewal.end
  );
});

test('period mismatches, later ambiguous snapshots and invalid signed evidence cannot release credits', async () => {
  for (const problem of [
    'number',
    'later-snapshot',
    'money',
    'owner',
    'environment',
    'tamper',
  ]) {
    const x = await observedRenewalFixture();
    await settleWaffoSession(x.f.session, database);
    await settleWaffoSession(await x.verified('payment'), database);
    const event: any = x.event(problem === 'money' ? 'payment' : 'period');
    const snapshot = structuredClone(x.renewed);
    if (problem === 'number') event.data.periodNumber = 3;
    if (problem === 'later-snapshot')
      snapshot.waffo!.snapshot.updatedAt = '2026-10-06T00:00:00Z';
    if (problem === 'money') event.data.chargedAmount = '0.01';
    if (problem === 'owner')
      event.data.merchantProvidedBuyerIdentity = 'other-user';
    if (problem === 'environment') event.mode = 'prod';
    const process = async () =>
      settleWaffoSession(
        await signedPeriodSession(snapshot, event, problem === 'tamper'),
        database
      );
    if (['money', 'owner', 'environment', 'tamper'].includes(problem))
      await assert.rejects(process());
    else await process();
    assert.equal((await grants(x.f.id)).length, 1);
  }
});

test('callback before renewal notifications cannot grant the previous period expiry', async () => {
  const x = await observedRenewalFixture();
  await settleWaffoSession(x.f.session, database);
  const lagging = structuredClone(x.renewed);
  lagging.waffo!.snapshot.currentPeriodStart = x.raw.initial.start;
  lagging.waffo!.snapshot.currentPeriodEnd = x.raw.initial.end;
  await settleWaffoSession(lagging, database);
  assert.equal((await read(x.receiptNo)).status, 'pending');
  assert.equal((await grants(x.f.id)).length, 1);
  await settleWaffoSession(await x.verified('payment'), database);
  await settleWaffoSession(await x.verified('period'), database);
  const renewal = (await grants(x.f.id)).find(
    (c) => c.orderNo === x.receiptNo
  )!;
  assert.equal(renewal.expiresAt!.toISOString(), x.raw.renewal.end);
  assert.equal((await grants(x.f.id)).length, 2);
});
