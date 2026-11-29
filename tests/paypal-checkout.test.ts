import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PayPalProvider } from '@/extensions/payment/paypal';
import { PaymentStatus, PaymentType } from '@/extensions/payment/types';

const provider = () =>
  new PayPalProvider({
    clientId: 'fixture',
    clientSecret: 'fixture',
    environment: 'sandbox',
  });
const response = (value: unknown) =>
  new Response(JSON.stringify(value), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
const purchase = (status: string | undefined) => ({
  id: 'ORDER_fixture',
  status: 'COMPLETED',
  purchase_units: [
    {
      custom_id: JSON.stringify({ user_id: 'buyer', order_no: 'local-order' }),
      amount: { currency_code: 'USD', value: '2.99' },
      payments: status
        ? {
            captures: [
              {
                id: 'CAP_fixture',
                status,
                amount: { currency_code: 'USD', value: '2.99' },
              },
            ],
          }
        : undefined,
    },
  ],
});

test('PayPal completed order with pending, denied or absent capture never grants success', async () => {
  const original = globalThis.fetch;
  try {
    for (const status of ['PENDING', 'DENIED', undefined, 'COMPLETED']) {
      globalThis.fetch = async (url) =>
        response(
          String(url).includes('oauth2')
            ? { access_token: 'synthetic', expires_in: 3600 }
            : purchase(status)
        );
      const session = await provider().getPaymentSession({
        sessionId: 'ORDER_fixture',
      });
      assert.equal(
        session.paymentStatus === PaymentStatus.SUCCESS,
        status === 'COMPLETED'
      );
      if (status === 'COMPLETED') {
        assert.equal(session.paymentInfo?.transactionId, 'CAP_fixture');
        assert.equal(session.paymentInfo?.paymentAmount, 299);
        assert.equal(session.metadata?.order_no, 'local-order');
      }
    }
  } finally {
    globalThis.fetch = original;
  }
});

test('PayPal retry uses stable distinct creation and capture keys; capture entry points share one key', async () => {
  const original = globalThis.fetch;
  const calls: { url: string; key: string }[] = [];
  try {
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      if (u.includes('oauth2'))
        return response({ access_token: 'synthetic', expires_in: 3600 });
      if (init?.method === 'POST') {
        const headers = new Headers(init.headers);
        const key = headers.get('PayPal-Request-Id')!;
        assert.match(key, /^[a-f0-9]{38}$/);
        assert.equal(headers.get('Prefer'), 'return=representation');
        calls.push({ url: u, key });
      }
      if (u.endsWith('/capture')) return response(purchase('COMPLETED'));
      if (init?.method === 'GET')
        return response({ ...purchase(undefined), status: 'APPROVED' });
      return response({
        id: 'ORDER_fixture',
        links: [
          {
            rel: 'approve',
            href: 'https://www.sandbox.paypal.com/checkoutnow?token=synthetic',
          },
        ],
      });
    };
    const p = provider();
    const order = {
      orderNo: 'local-order',
      type: PaymentType.ONE_TIME,
      price: { currency: 'USD', amount: 299 },
    };
    await p.createPayment({ order });
    await p.createPayment({ order });
    await p.getPaymentSession({ sessionId: 'ORDER_fixture' });
    await p.capturePayment('ORDER_fixture');
    assert.equal(calls.length, 4);
    assert.equal(calls[0].key, calls[1].key);
    assert.equal(calls[2].key, calls[3].key);
    assert.notEqual(calls[0].key, calls[2].key);
  } finally {
    globalThis.fetch = original;
  }
});
