import assert from 'node:assert/strict';
import test from 'node:test';
import {
  explicitAnalyticsExclusion,
  internalAnalyticsPath,
  paymentReferrer,
  persistentAnalyticsExclusion,
} from '../src/shared/lib/analytics-policy';
import { getAcquisitionSource } from '../src/shared/lib/acquisition';
import { safeAuthReturn } from '../src/shared/lib/auth-return';
import { orderAnalyticsPurchase } from '../src/shared/lib/order-analytics';
import { checkoutEnvironment } from '../src/shared/lib/payment-environment';
import {
  reportVerifiedPurchase,
  parseVerifiedPurchase,
  reportPendingPurchase,
} from '../src/shared/lib/purchase-analytics';

test('internal and explicit QA traffic are excluded while genuine product customers remain measurable', () => {
  assert(
    !persistentAnalyticsExclusion(
      'https://shop.test/auth-popup?provider=google'
    )
  );
  assert(!persistentAnalyticsExclusion('https://shop.test/ja/auth-callback'));
  assert(persistentAnalyticsExclusion('https://shop.test/zh/admin/users'));
  for (const p of [
    '/admin',
    '/zh/admin/users',
    '/pt/admin',
    '/auth-popup',
    '/ja/auth-callback',
  ])
    assert(internalAnalyticsPath(p), p);
  for (const p of [
    '/flat-lay',
    '/remove-person-from-clothing-photo',
    '/settings/payments',
    '/administrator',
    '/ja/ghost-mannequin',
  ])
    assert(!internalAnalyticsPath(p), p);
  for (const q of [
    '?analytics=off',
    '?utm_medium=qa',
    '?utm_source=plausible-check',
  ])
    assert(explicitAnalyticsExclusion('https://shop.test/' + q));
  assert(
    !explicitAnalyticsExclusion('https://shop.test/?utm_source=chatgpt.com')
  );
  assert(!paymentReferrer('https://paypal.com.evil.test/'));
  for (const ref of [
    'https://cashier.waffo.com/',
    'https://checkout.stripe.com/',
    'https://www.paypal.com/',
  ]) {
    assert(paymentReferrer(ref));
    assert.equal(getAcquisitionSource('https://shop.test/', ref), '');
  }
});
test('OAuth returns retain the exact task, locale, query and upload anchor without allowing external redirects', () => {
  for (const p of [
    '/remove-person-from-clothing-photo?background=linen#garment-upload',
    '/vi/xoa-nguoi-mau-khoi-anh-quan-ao',
    '/pricing?checkout=starter&entry=trial',
  ])
    assert.equal(safeAuthReturn(p), p);
  for (const p of [
    'https://evil.test/',
    '//evil.test/',
    '/\\evil.test/',
    '/%5cevil.test',
    '/%2fevil.test',
    '/auth-popup?provider=google',
    '/ja/sign-in',
    '/\nevil',
  ])
    assert.equal(safeAuthReturn(p), '/');
});
test('only paid, live, server-settled amounts produce a purchase; discounts use the paid amount', () => {
  const base = {
    status: 'paid',
    orderNo: 'order-123',
    productId: 'starter',
    paymentEnvironment: 'prod',
    paymentAmount: 249,
    paymentCurrency: 'usd',
    paidAt: new Date('2026-11-05T00:00:00Z'),
  };
  assert.deepEqual(orderAnalyticsPurchase(base), {
    transaction_id: 'order-123',
    value: 2.49,
    currency: 'USD',
    item_id: 'starter',
  });
  for (const status of ['pending', 'failed', 'refunded', 'manual_review'])
    assert.equal(orderAnalyticsPurchase({ ...base, status }), null);
  for (const paymentEnvironment of ['test', 'sandbox', null])
    assert.equal(orderAnalyticsPurchase({ ...base, paymentEnvironment }), null);
  assert.equal(orderAnalyticsPurchase({ ...base, paidAt: null }), null);
  assert.equal(
    orderAnalyticsPurchase({ ...base, paidAt: new Date('2026-10-29') }),
    null
  );
  assert.equal(orderAnalyticsPurchase({ ...base, paymentAmount: null }), null);
  assert.equal(
    orderAnalyticsPurchase({ ...base, paymentCurrency: null }),
    null
  );
  assert.equal(
    checkoutEnvironment('paypal', { paypal_environment: 'sandbox' }),
    'test'
  );
  assert.equal(
    checkoutEnvironment('paypal', { paypal_environment: 'production' }),
    'prod'
  );
  assert.equal(
    checkoutEnvironment('stripe', { stripe_secret_key: 'sk_test_fixture' }),
    'test'
  );
  assert.equal(
    checkoutEnvironment('stripe', { stripe_secret_key: 'sk_live_fixture' }),
    'prod'
  );
});
test('purchase events have the standard payload, no personal fields and do not repeat on refresh/storage failure', async () => {
  const saved = new Map<string, string>();
  let cookie = '';
  const calls: unknown[][] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      location: {
        href: 'https://shop.test/payment/result',
        protocol: 'https:',
      },
    },
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      get cookie() {
        return cookie;
      },
      set cookie(v: string) {
        cookie = v.includes('1970') ? '' : v;
      },
    },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => saved.get(k),
      setItem: (k: string, v: string) => saved.set(k, v),
    },
  });
  try {
    const purchase = {
      transaction_id: 'verified-one',
      value: 2.99,
      currency: 'USD',
      item_id: 'starter',
    };
    const send = (...args: unknown[]) => calls.push(args);
    assert(reportVerifiedPurchase(purchase, 'G-TEST', send));
    assert(!reportVerifiedPurchase(purchase, 'G-TEST', send));
    assert.deepEqual(calls, [
      [
        'event',
        'purchase',
        {
          transaction_id: 'verified-one',
          value: 2.99,
          currency: 'USD',
          items: [{ item_id: 'starter', price: 2.99, quantity: 1 }],
          send_to: 'G-TEST',
        },
      ],
    ]);
    cookie = 'gmt_internal=1';
    assert(
      !reportVerifiedPurchase(
        { ...purchase, transaction_id: 'qa-order' },
        'G-TEST',
        send
      )
    );
    cookie = '';
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked');
      },
    });
    assert(
      reportVerifiedPurchase(
        { ...purchase, transaction_id: 'storage-blocked' },
        'G-TEST',
        send
      )
    );
    assert(
      !reportVerifiedPurchase(
        { ...purchase, transaction_id: 'storage-blocked' },
        'G-TEST',
        send
      )
    );
    for (const p of [
      null,
      { ...purchase, value: -1 },
      { ...purchase, currency: 'usd' },
      { ...purchase, transaction_id: 'https://bad.test' },
    ])
      assert.equal(parseVerifiedPurchase(p), null);
    const originalFetch = globalThis.fetch;
    let requests = 0;
    globalThis.fetch = async () => {
      requests++;
      return new Response('{}', { status: 401 });
    };
    cookie = 'gmt_purchase=not-confirmed';
    try {
      await reportPendingPurchase('G-TEST', send);
      await reportPendingPurchase('G-TEST', send);
      assert.equal(requests, 1);
      assert.equal(calls.length, 2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  } finally {
    for (const k of ['window', 'document', 'localStorage'])
      delete (globalThis as any)[k];
  }
});
