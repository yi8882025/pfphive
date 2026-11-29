import { canCancelSubscription } from '../src/shared/lib/subscription-cancellation';
import {
  getAvailablePaymentProviders,
  isPayPalCheckoutConfigured,
} from '../src/shared/lib/payment-choices';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  validateWaffoSettings,
  getWaffoCheckoutReadiness,
} from '../src/shared/lib/waffo-config';
import {
  parsePaymentResult,
  paymentStatuses,
} from '../src/shared/lib/payment-status';
import {
  getAllSettingNames,
  getSettings,
  publicSettingNames,
} from '../src/shared/services/settings';

const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const productIds = [
  'credits-20',
  'credits-60',
  'credits-150',
  'starter-monthly',
  'store-monthly',
  'catalog-monthly',
];
const products = Object.fromEntries(
  productIds.map((id, i) => [id, `PROD_fixture${i}`])
);
const configured = {
  waffo_enabled: 'true',
  waffo_environment: 'test',
  waffo_merchant_id: 'MER_fixture',
  waffo_store_id: 'STO_fixture',
  waffo_private_key: 'test-only-fixture-not-a-real-key',
  waffo_product_ids: JSON.stringify({ test: products, prod: {} }),
};

test('disabled or incomplete Waffo cannot offer checkout; test mapping cannot activate prod', () => {
  assert.deepEqual(getWaffoCheckoutReadiness({}), {
    checkout: false,
    subscription: false,
  });
  assert.deepEqual(getWaffoCheckoutReadiness(configured), {
    checkout: true,
    subscription: true,
  });
  assert.throws(() =>
    validateWaffoSettings({ ...configured, waffo_environment: 'prod' })
  );
  for (const key of [
    'waffo_private_key',
    'waffo_store_id',
    'waffo_merchant_id',
    'waffo_product_ids',
  ]) {
    assert.throws(() => validateWaffoSettings({ ...configured, [key]: '' }));
    assert.deepEqual(getWaffoCheckoutReadiness({ ...configured, [key]: '' }), {
      checkout: false,
      subscription: false,
    });
  }
});
test('partial mappings do not advertise all monthly plans as ready', () => {
  assert.deepEqual(
    getWaffoCheckoutReadiness({
      ...configured,
      waffo_product_ids: JSON.stringify({
        test: { 'starter-monthly': 'PROD_one' },
      }),
    }),
    { checkout: false, subscription: false }
  );
  for (const map of ['null', '[]', '{"other":{}}', '{"test":{"x":"invalid"}}'])
    assert.throws(() =>
      validateWaffoSettings({ ...configured, waffo_product_ids: map })
    );
});
test('private key participates in environment reads, never in forms or public settings', async () => {
  assert.ok((await getAllSettingNames()).includes('waffo_private_key'));
  assert.ok(
    !(await getSettings()).some(
      (setting) => setting.name === 'waffo_private_key'
    )
  );
  assert.deepEqual(
    publicSettingNames.filter((name) => name.startsWith('waffo_')),
    ['waffo_enabled']
  );
});
test('result parser accepts only verified API status shapes, strips unrelated fields', () => {
  for (const status of paymentStatuses)
    assert.equal(
      parsePaymentResult({ status, amount: 999, currency: 'usd', credits: 60 })
        .status,
      status
    );
  assert.deepEqual(
    parsePaymentResult({
      status: 'paid',
      amount: 999,
      currency: 'usd',
      credits: 60,
      token: 'not-returned',
    }),
    { status: 'paid', amount: 999, currency: 'USD', credits: 60 }
  );
  for (const data of [
    null,
    {},
    { status: 'success' },
    { status: 'paid', amount: '999', currency: 'USD', credits: 60 },
    { status: 'paid', amount: 999, currency: 'USD', credits: -1 },
  ])
    assert.throws(() => parsePaymentResult(data));
});
test('all six locales preserve legacy packs and exactly match authorized monthly contract', () => {
  for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
    const root = `src/config/locale/messages/${locale}`;
    const items = json(`${root}/pages/pricing.json`).page.sections.pricing
      .items;
    assert.deepEqual(
      items.map((item: any) => [
        item.product_id,
        item.amount,
        item.credits,
        item.valid_days,
      ]),
      [
        ['credits-20', 499, 20, 365],
        ['credits-60', 1299, 60, 365],
        ['credits-150', 2999, 150, 365],
        ['starter-monthly', 999, 60, 31],
        ['store-monthly', 1999, 160, 31],
        ['catalog-monthly', 3999, 400, 31],
      ]
    );
    for (const item of items.slice(3)) {
      assert.equal(item.interval, 'month');
      assert.deepEqual(item.payment_providers, ['waffo']);
    }
    for (const status of [...paymentStatuses, 'error', 'auth'])
      assert.ok(json(`${root}/common.json`).payment_result[status].description);
    assert.doesNotMatch(
      JSON.stringify(items),
      /\bfree\b|no signup|无需注册|unlimited|priority queue/i
    );
  }
});

test('production deployment cannot advertise test-mode Waffo checkout', () => {
  assert.deepEqual(
    getWaffoCheckoutReadiness({ ...configured, waffo_environment: '' }),
    { checkout: false, subscription: false }
  );
  assert.deepEqual(getWaffoCheckoutReadiness(configured, 'production'), {
    checkout: false,
    subscription: false,
  });
});

test('one-time choices retain PayPal independently of the default provider and Waffo readiness', () => {
  const item = { interval: 'one-time' as const };
  const paypal = {
    paypal_enabled: 'true',
    paypal_checkout_ready: 'true',
    default_payment_provider: 'waffo',
    select_payment_enabled: 'false',
  };
  const waffo = {
    waffo_enabled: 'true',
    waffo_checkout_ready: 'true',
    waffo_subscription_ready: 'true',
  };
  assert.deepEqual(getAvailablePaymentProviders(paypal, item), ['paypal']);
  assert.deepEqual(getAvailablePaymentProviders(waffo, item), ['waffo']);
  assert.deepEqual(
    getAvailablePaymentProviders({ ...paypal, ...waffo }, item),
    ['paypal', 'waffo']
  );
  assert.deepEqual(
    getAvailablePaymentProviders(
      { ...paypal, ...waffo, waffo_checkout_ready: 'false' },
      item
    ),
    ['paypal']
  );
  assert.deepEqual(
    getAvailablePaymentProviders(
      { ...paypal, ...waffo, paypal_checkout_ready: 'false' },
      item
    ),
    ['waffo']
  );
  assert.deepEqual(
    getAvailablePaymentProviders({ paypal_enabled: 'true' }, item),
    []
  );
  assert.deepEqual(
    getAvailablePaymentProviders(
      { ...paypal, ...waffo },
      { interval: 'month', payment_providers: ['waffo'] }
    ),
    ['waffo']
  );
  assert.deepEqual(
    getAvailablePaymentProviders(paypal, { interval: 'month' }),
    []
  );
});
test('PayPal readiness requires enabled server credentials and live mode on production', () => {
  assert.equal(isPayPalCheckoutConfigured({ paypal_enabled: 'true' }), false);
  const paypal = {
    paypal_enabled: 'true',
    paypal_client_id: 'fixture',
    paypal_client_secret: 'fixture',
    paypal_environment: 'sandbox',
  };
  assert.equal(isPayPalCheckoutConfigured(paypal), true);
  assert.equal(isPayPalCheckoutConfigured(paypal, 'production'), false);
  assert.equal(
    isPayPalCheckoutConfigured(
      { ...paypal, paypal_environment: 'production' },
      'production'
    ),
    true
  );
});

test('Waffo overdue subscriptions can cancel, without widening other providers', () => {
  for (const paymentProvider of ['waffo', 'paypal', 'stripe', 'creem']) {
    for (const status of ['active', 'trialing'])
      assert.equal(canCancelSubscription({ paymentProvider, status }), true);
    assert.equal(
      canCancelSubscription({ paymentProvider, status: 'past_due' }),
      paymentProvider === 'waffo'
    );
    for (const status of [
      'pending',
      'pending_cancel',
      'canceled',
      'expired',
      'paused',
    ])
      assert.equal(canCancelSubscription({ paymentProvider, status }), false);
  }
  for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
    const billing = json(
      `src/config/locale/messages/${locale}/settings/billing.json`
    );
    assert.ok(billing.list.tabs.past_due);
    assert.ok(billing.view.past_due_tip);
  }
});
