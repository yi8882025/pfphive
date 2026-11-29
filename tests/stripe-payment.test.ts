import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import Stripe from 'stripe';
import { eq } from 'drizzle-orm';

import { envConfigs } from '@/config';
import { credit, order, user } from '@/config/db/schema';
import { StripeProvider } from '@/extensions/payment/stripe';
import {
  PaymentEventType,
  PaymentStatus,
  PaymentType,
  type PaymentOrder,
} from '@/extensions/payment/types';
import { getAvailablePaymentProviders } from '@/shared/lib/payment-choices';
import {
  isStripeCheckoutConfigured,
  isStripeConfigured,
} from '@/shared/lib/stripe-config';
import {
  getPaymentServiceWithConfigs,
  handleCheckoutSuccess,
} from '@/shared/services/payment';
import { openPaymentTestDatabase } from './helpers/waffo-test-database';

// Synthetic Stripe responses + real SDK signing + isolated SQLite ledger.
// These tests do not claim that a merchant sandbox or live payment succeeded.
const configs = {
  stripe_enabled: 'true',
  stripe_secret_key: 'sk_test_synthetic_fixture',
  stripe_publishable_key: 'pk_test_synthetic_fixture',
  stripe_signing_secret: 'whsec_synthetic_fixture',
};
const provider = () =>
  new StripeProvider({
    secretKey: configs.stripe_secret_key,
    publishableKey: configs.stripe_publishable_key,
    signingSecret: configs.stripe_signing_secret,
  });
const signer = new Stripe(configs.stripe_secret_key);
function request(type: string, session: Record<string, unknown>, live = false) {
  const payload = JSON.stringify({
    id: 'evt_synthetic',
    object: 'event',
    type,
    livemode: live,
    data: { object: session },
  });
  return new Request('https://example.invalid/api/payment/notify/stripe', {
    method: 'POST',
    body: payload,
    headers: {
      'stripe-signature': signer.webhooks.generateTestHeaderString({
        payload,
        secret: configs.stripe_signing_secret,
      }),
    },
  });
}
function checkout(id = 'fixture') {
  return {
    id: `cs_test_${id}`,
    object: 'checkout.session',
    livemode: false,
    status: 'complete',
    payment_status: 'paid',
    currency: 'usd',
    amount_subtotal: 499,
    amount_total: 499,
    created: Math.floor(Date.now() / 1000),
    metadata: { order_no: id, user_id: id },
  };
}

test('Stripe readiness rejects missing, mixed-mode and production test credentials', () => {
  assert.equal(isStripeCheckoutConfigured(configs), true);
  assert.equal(isStripeCheckoutConfigured(configs, 'production'), false);
  const live = {
    ...configs,
    stripe_secret_key: 'sk_live_synthetic_fixture',
    stripe_publishable_key: 'pk_live_synthetic_fixture',
  };
  assert.equal(isStripeCheckoutConfigured(live, 'production'), true);
  for (const key of [
    'stripe_secret_key',
    'stripe_publishable_key',
    'stripe_signing_secret',
  ])
    assert.equal(isStripeConfigured({ ...configs, [key]: '' }), false);
  assert.equal(
    isStripeConfigured({ ...configs, stripe_publishable_key: 'pk_live_wrong' }),
    false
  );
  assert.equal(
    isStripeCheckoutConfigured({ ...configs, stripe_enabled: 'false' }),
    false
  );
});

test('Stripe button requires derived server readiness; other channels and monthly policy remain', () => {
  const item = { interval: 'one-time' as const };
  assert.deepEqual(getAvailablePaymentProviders(configs, item), []);
  assert.deepEqual(
    getAvailablePaymentProviders(
      {
        ...configs,
        stripe_checkout_ready: 'true',
        paypal_enabled: 'true',
        paypal_checkout_ready: 'true',
      },
      item
    ),
    ['paypal', 'stripe']
  );
  assert.deepEqual(
    getAvailablePaymentProviders(
      { ...configs, stripe_checkout_ready: 'true' },
      {
        interval: 'month',
        payment_providers: ['waffo'],
      }
    ),
    []
  );
});

test('disabling new sales preserves Stripe reconciliation; incomplete Stripe does not break PayPal', async () => {
  const service = getPaymentServiceWithConfigs({
    ...configs,
    stripe_enabled: 'false',
  });
  const stripe = service.getProvider('stripe');
  assert.ok(stripe);
  await assert.rejects(stripe.createPayment({ order: {} }), /disabled/);
  const paypal = getPaymentServiceWithConfigs({
    stripe_enabled: 'true',
    paypal_enabled: 'true',
    paypal_client_id: 'synthetic',
    paypal_client_secret: 'synthetic',
  });
  assert.equal(paypal.getProvider('paypal')?.name, 'paypal');
});

test('real SDK signature verification rejects forgery and test/live crossover', async () => {
  await assert.rejects(
    provider().getPaymentEvent({
      req: new Request('https://example.invalid', {
        method: 'POST',
        body: '{}',
        headers: { 'stripe-signature': 't=1,v1=invalid' },
      }),
    })
  );
  await assert.rejects(
    provider().getPaymentEvent({
      req: request('checkout.session.completed', checkout(), true),
    }),
    /mode mismatch/
  );
  await assert.rejects(
    provider().getPaymentEvent({
      req: request('checkout.session.completed', {
        ...checkout(),
        livemode: true,
      }),
    }),
    /mode mismatch/
  );
});

test('completed and delayed payments map to fulfillment; unpaid sessions never report success', async () => {
  for (const type of [
    'checkout.session.completed',
    'checkout.session.async_payment_succeeded',
  ]) {
    const event = await provider().getPaymentEvent({
      req: request(type, checkout()),
    });
    assert.equal(event.eventType, PaymentEventType.CHECKOUT_SUCCESS);
    assert.equal(event.paymentSession?.paymentStatus, PaymentStatus.SUCCESS);
  }
  const unpaid = await provider().getPaymentEvent({
    req: request('checkout.session.completed', {
      ...checkout(),
      payment_status: 'unpaid',
    }),
  });
  assert.equal(unpaid.paymentSession?.paymentStatus, PaymentStatus.PROCESSING);
  const expired = await provider().getPaymentEvent({
    req: request('checkout.session.expired', {
      ...checkout(),
      status: 'expired',
      payment_status: 'unpaid',
    }),
  });
  assert.equal(expired.paymentSession?.paymentStatus, PaymentStatus.CANCELED);
  const ignored = await provider().getPaymentEvent({
    req: request('payment_intent.created', {}),
  });
  assert.equal(ignored.eventType, undefined);
  const failed = await provider().getPaymentEvent({
    req: request('invoice.payment_failed', {}),
  });
  assert.equal(failed.eventType, PaymentEventType.PAYMENT_FAILED);
  assert.equal(failed.paymentSession, undefined);
});

test('all five packs use authoritative amounts, ownership metadata and stable request keys', async () => {
  for (const [credits, amount] of [
    [20, 299],
    [80, 699],
    [300, 1499],
    [900, 3999],
    [2400, 9999],
  ]) {
    const instance = provider();
    let captured: any;
    // Replace transport only; no external call or real account is used.
    (instance as any).client = {
      checkout: {
        sessions: {
          create: async (params: any, options: any) => {
            captured = { params, options };
            return {
              id: 'cs_test_synthetic',
              url: 'https://example.invalid/checkout',
            };
          },
        },
      },
    };
    const input: PaymentOrder = {
      type: PaymentType.ONE_TIME,
      orderNo: `pack-${credits}`,
      price: { amount, currency: 'usd' },
      description: `${credits} credits`,
      metadata: { order_no: `pack-${credits}`, user_id: 'synthetic' },
      successUrl: 'https://example.invalid/success',
      cancelUrl: 'https://example.invalid/pricing',
    };
    await instance.createPayment({ order: input });
    assert.equal(captured.params.line_items[0].price_data.unit_amount, amount);
    assert.equal(captured.params.mode, 'payment');
    assert.deepEqual(captured.params.managed_payments, { enabled: false });
    assert.deepEqual(
      captured.params.payment_intent_data.metadata,
      input.metadata
    );
    assert.equal(captured.params.client_reference_id, input.orderNo);
    assert.equal(captured.options.idempotencyKey, `checkout-${input.orderNo}`);
  }
});

test('paid Checkout retains expanded invoice links and cancellation preserves the paid period', async () => {
  const instance = provider();
  let update: any;
  (instance as any).client = {
    checkout: {
      sessions: {
        retrieve: async () => ({
          ...checkout(),
          invoice: {
            id: 'in_fixture',
            hosted_invoice_url: 'https://invoice.stripe.com/fixture',
          },
        }),
      },
    },
    subscriptions: {
      cancel: async () => {
        throw new Error('Immediate cancellation must never be called');
      },
      update: async (id: string, params: any) => {
        update = { id, params };
        return {
          id,
          status: 'active',
          cancel_at_period_end: true,
          cancel_at: 1900000000,
          canceled_at: 1890000000,
          items: {
            data: [
              {
                current_period_start: 1897408000,
                current_period_end: 1900000000,
                price: {
                  id: 'price_fixture',
                  product: 'prod_fixture',
                  unit_amount: 999,
                  currency: 'usd',
                  recurring: { interval: 'month', interval_count: 1 },
                },
              },
            ],
          },
        };
      },
    },
  };
  const session = await instance.getPaymentSession({
    sessionId: 'cs_test_fixture',
  });
  assert.equal(session.paymentInfo?.invoiceId, 'in_fixture');
  assert.equal(
    session.paymentInfo?.invoiceUrl,
    'https://invoice.stripe.com/fixture'
  );
  const canceled = await instance.cancelSubscription({
    subscriptionId: 'sub_fixture',
  });
  assert.deepEqual(update, {
    id: 'sub_fixture',
    params: { cancel_at_period_end: true },
  });
  assert.equal(canceled.subscriptionInfo?.status, 'pending_cancel');
  assert.equal(
    canceled.subscriptionInfo?.currentPeriodEnd?.getTime(),
    1900000000000
  );
});

let testDb: Awaited<ReturnType<typeof openPaymentTestDatabase>>;
const previousDb = { ...envConfigs };
before(async () => {
  assert.equal(
    process.env.WAFFO_TEST_DATABASE_FILE,
    undefined,
    'This suite uses a fresh local database only'
  );
  testDb = await openPaymentTestDatabase();
  envConfigs.database_url = testDb.url;
  envConfigs.database_auth_token = '';
  envConfigs.database_provider = 'sqlite';
  envConfigs.db_singleton_enabled = 'false';
});
after(() => {
  testDb?.client.close();
  Object.assign(envConfigs, previousDb);
});

test('large Stripe packs settle once with their exact credit allowance', async () => {
  for (const [sku, amount, credits] of [
    ['credits-900', 3999, 900],
    ['credits-2400', 9999, 2400],
  ] as const) {
    const id = `stripe-${sku}-${testDb.runId}`;
    await testDb.database
      .insert(user)
      .values({
        id,
        name: 'Synthetic',
        email: `${id}@example.invalid`,
        emailVerified: true,
      });
    await testDb.database
      .insert(order)
      .values({
        id,
        orderNo: id,
        userId: id,
        status: 'created',
        amount,
        currency: 'usd',
        paymentProvider: 'stripe',
        paymentSessionId: `cs_test_${id}`,
        productId: sku,
        paymentType: 'one-time',
        checkoutInfo: '{}',
        creditsAmount: credits,
        creditsValidDays: 365,
      });
    const [saved] = await testDb.database
      .select()
      .from(order)
      .where(eq(order.id, id));
    const paid = (
      await provider().getPaymentEvent({
        req: request('checkout.session.completed', {
          ...checkout(id),
          amount_subtotal: amount,
          amount_total: amount,
        }),
      })
    ).paymentSession!;
    await handleCheckoutSuccess({ order: saved, session: paid });
    await handleCheckoutSuccess({ order: saved, session: paid });
    const rows = await testDb.database
      .select()
      .from(credit)
      .where(eq(credit.orderNo, id));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].remainingCredits, credits);
  }
});

test('signed notifications grant exactly once in the real ledger; mismatches and unpaid purchases grant nothing', async () => {
  const id = `stripe-${testDb.runId}`;
  await testDb.database.insert(user).values({
    id,
    name: 'Synthetic',
    email: `${id}@example.invalid`,
    emailVerified: true,
  });
  await testDb.database.insert(order).values({
    id,
    orderNo: id,
    userId: id,
    status: 'created',
    amount: 499,
    currency: 'usd',
    paymentProvider: 'stripe',
    paymentSessionId: `cs_test_${id}`,
    productId: 'credits-20',
    paymentType: 'one-time',
    checkoutInfo: '{}',
    creditsAmount: 20,
    creditsValidDays: 365,
  });
  const [saved] = await testDb.database
    .select()
    .from(order)
    .where(eq(order.id, id));
  const paid = (
    await provider().getPaymentEvent({
      req: request('checkout.session.completed', checkout(id)),
    })
  ).paymentSession!;
  for (const changed of [
    { metadata: { ...paid.metadata, user_id: 'someone-else' } },
    { metadata: {} },
    { paymentResult: { ...paid.paymentResult, id: 'cs_test_other' } },
    { paymentInfo: { ...paid.paymentInfo!, paymentCurrency: 'eur' } },
    { paymentInfo: { ...paid.paymentInfo!, amount: 1 } },
  ])
    await assert.rejects(
      handleCheckoutSuccess({ order: saved, session: { ...paid, ...changed } })
    );
  await handleCheckoutSuccess({
    order: saved,
    session: { ...paid, paymentStatus: PaymentStatus.PROCESSING },
  });
  assert.equal(
    (await testDb.database.select().from(credit).where(eq(credit.orderNo, id)))
      .length,
    0
  );
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      // Local SQLite serializes writes. Re-delivery after a lock failure models
      // the provider retrying a non-2xx notification, without hiding other errors.
      for (let attempt = 0; ; attempt++) {
        try {
          await handleCheckoutSuccess({ order: saved, session: paid });
          break;
        } catch (error) {
          if (attempt >= 10 || !/SQLITE_BUSY/.test(String(error))) throw error;
          await new Promise((resolve) =>
            setTimeout(resolve, 20 * (attempt + 1))
          );
        }
      }
    })
  );
  const grants = await testDb.database
    .select()
    .from(credit)
    .where(eq(credit.orderNo, id));
  assert.equal(grants.length, 1);
  assert.equal(grants[0].credits, 20);
  assert.equal(grants[0].remainingCredits, 20);
  assert.ok(grants[0].expiresAt && grants[0].expiresAt > new Date());
  assert.equal(
    (await testDb.database.select().from(order).where(eq(order.id, id)))[0]
      .status,
    'paid'
  );
});

test('native wallet Checkout Sessions use Elements and preserve server prices and reconciliation metadata', async () => {
  for (const [amount, credits] of [
    [299, 20],
    [699, 80],
    [1499, 300],
  ]) {
    const instance = provider();
    let captured: any;
    (instance as any).client = {
      checkout: {
        sessions: {
          create: async (params: any, options: any) => {
            captured = { params, options };
            return {
              id: 'cs_test_wallet',
              url: null,
              client_secret: 'cs_test_wallet_secret_synthetic',
              expires_at: 2000000000,
            };
          },
        },
      },
    };
    const result = await instance.createPayment({
      order: {
        checkoutUi: 'elements',
        type: PaymentType.ONE_TIME,
        orderNo: `wallet-${credits}`,
        price: { amount, currency: 'usd' },
        description: `${credits / 2} Standard images`,
        successUrl:
          'https://example.invalid/api/payment/callback?order_no=wallet',
        cancelUrl: 'https://example.invalid/pricing',
        metadata: { order_no: `wallet-${credits}`, user_id: 'owner' },
      },
    });
    assert.equal(captured.params.ui_mode, 'elements');
    assert.equal(captured.params.line_items[0].price_data.unit_amount, amount);
    assert.equal(
      captured.params.return_url,
      'https://example.invalid/api/payment/callback?order_no=wallet'
    );
    assert.equal(captured.params.success_url, undefined);
    assert.equal(captured.params.cancel_url, undefined);
    assert.equal(captured.params.payment_method_types, undefined);
    assert.equal(captured.params.payment_intent_data.metadata.user_id, 'owner');
    assert.equal(captured.options.idempotencyKey, `checkout-wallet-${credits}`);
    assert.equal(
      result.checkoutInfo.clientSecret,
      'cs_test_wallet_secret_synthetic'
    );
    assert.equal(result.checkoutInfo.expiresAt, 2000000000);
    assert.equal(result.checkoutInfo.checkoutUrl, '');
  }
});

test('wallet Checkout rejects subscription use and incomplete Stripe responses', async () => {
  const instance = provider();
  (instance as any).client = {
    checkout: {
      sessions: {
        create: async () => ({
          id: 'cs_test_wallet',
          url: null,
          client_secret: null,
        }),
      },
    },
  };
  await assert.rejects(
    instance.createPayment({
      order: {
        checkoutUi: 'elements',
        type: PaymentType.ONE_TIME,
        price: { amount: 299, currency: 'usd' },
        successUrl: 'https://example.invalid/return',
      },
    }),
    /create payment failed/
  );
  await assert.rejects(
    instance.createPayment({
      order: {
        checkoutUi: 'elements',
        type: PaymentType.SUBSCRIPTION,
        plan: { interval: 'month' as any, name: 'Local subscription' },
        price: { amount: 299, currency: 'usd' },
        successUrl: 'https://example.invalid/return',
      },
    }),
    /Wallet checkout requires/
  );
});
