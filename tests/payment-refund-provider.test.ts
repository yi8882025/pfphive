import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHmac } from 'node:crypto';
import { StripeProvider } from '@/extensions/payment/stripe';
import { PayPalProvider } from '@/extensions/payment/paypal';
import { CreemProvider } from '@/extensions/payment/creem';
import {
  PaymentEventType,
  RefundRejectedError,
} from '@/extensions/payment/types';

const request = {
  orderNo: 'fixture',
  transactionId: 'pi_fixture',
  amount: 1000,
  currency: 'usd',
};
test('Stripe refund resolves checkout and sends full amount with stable idempotency key', async () => {
  const provider = new StripeProvider({
    secretKey: 'sk_test_synthetic',
    publishableKey: 'pk_test_synthetic',
  });
  let calls = 0;
  (provider as any).client = {
    checkout: {
      sessions: {
        retrieve: async (id: string) => {
          assert.equal(id, 'cs_fixture');
          return { payment_intent: 'pi_fixture' };
        },
      },
    },
    refunds: {
      create: async (params: any, options: any) => {
        calls++;
        assert.equal(params.payment_intent, 'pi_fixture');
        assert.equal(params.amount, 1000);
        assert.equal(options.idempotencyKey, 'refund-fixture');
        return {
          id: 're_fixture',
          status: 'succeeded',
          amount: 1000,
          currency: 'usd',
          created: 1791766800,
        };
      },
    },
  };
  const receipt = await provider.refundPayment({
    ...request,
    transactionId: 'cs_fixture',
  });
  assert.equal(receipt.status, 'succeeded');
  assert.equal(receipt.amount, 1000);
  assert.equal(calls, 1);
});
test('PayPal capture and subscription sale refunds use sandbox URLs and request representations', async () => {
  const previous = globalThis.fetch;
  try {
    for (const sale of [false, true]) {
      const provider = new PayPalProvider({
        clientId: 'synthetic',
        clientSecret: 'synthetic',
        environment: 'sandbox',
      });
      (provider as any).accessToken = 'synthetic';
      (provider as any).tokenExpiry = Date.now() + 3600000;
      globalThis.fetch = (async (input: any, init: any) => {
        assert.equal(
          String(input),
          `https://api-m.sandbox.paypal.com/${sale ? 'v1/payments/sale' : 'v2/payments/captures'}/PAY_fixture/refund`
        );
        assert.equal(init.headers['PayPal-Request-Id'], 'refund-fixture');
        assert.equal(init.headers.Prefer, 'return=representation');
        assert.deepEqual(
          JSON.parse(init.body).amount,
          sale
            ? { total: '10.00', currency: 'USD' }
            : { value: '10.00', currency_code: 'USD' }
        );
        return Response.json({
          id: 'REF_fixture',
          status: 'COMPLETED',
          amount: sale
            ? { total: '10.00', currency: 'USD' }
            : { value: '10.00', currency_code: 'USD' },
        });
      }) as typeof fetch;
      const receipt = await provider.refundPayment({
        ...request,
        invoiceId: 'PAY_fixture',
        paymentType: sale ? 'renew' : 'one-time',
      });
      assert.equal(receipt.status, 'succeeded');
      assert.equal(receipt.amount, 1000);
    }
  } finally {
    globalThis.fetch = previous;
  }
});
test('PayPal known rejection differs from uncertain server failure', async () => {
  const previous = globalThis.fetch;
  const provider = new PayPalProvider({
    clientId: 'synthetic',
    clientSecret: 'synthetic',
    environment: 'sandbox',
  });
  (provider as any).accessToken = 'synthetic';
  (provider as any).tokenExpiry = Date.now() + 3600000;
  try {
    globalThis.fetch = (async () =>
      Response.json({ name: 'DECLINED' }, { status: 422 })) as typeof fetch;
    await assert.rejects(
      provider.refundPayment({ ...request, invoiceId: 'PAY_fixture' }),
      RefundRejectedError
    );
    globalThis.fetch = (async () =>
      Response.json({}, { status: 500 })) as typeof fetch;
    await assert.rejects(
      provider.refundPayment({ ...request, invoiceId: 'PAY_fixture' }),
      (error: any) => !(error instanceof RefundRejectedError)
    );
  } finally {
    globalThis.fetch = previous;
  }
});
test('Creem confirmed signed refund maps original full payment and actual timestamp', async () => {
  const secret = 'synthetic-signing-secret';
  const provider = new CreemProvider({
    apiKey: 'synthetic',
    signingSecret: secret,
    environment: 'sandbox',
  });
  const payload = JSON.stringify({
    eventType: 'refund.created',
    object: {
      id: 'ref_fixture',
      status: 'succeeded',
      refund_currency: 'USD',
      created_at: 1791766800000,
      transaction: {
        id: 'tran_fixture',
        status: 'refunded',
        amount_paid: 1000,
      },
    },
  });
  const req = (signature: string) =>
    new Request('https://example.invalid/webhook', {
      method: 'POST',
      body: payload,
      headers: { 'creem-signature': signature },
    });
  const event = await provider.getPaymentEvent({
    req: req(createHmac('sha256', secret).update(payload).digest('hex')),
  });
  assert.equal(event.eventType, PaymentEventType.PAYMENT_REFUNDED);
  assert.equal(event.refund!.amount, 1000);
  assert.equal(event.refund!.transactionId, 'tran_fixture');
  assert.equal(event.refund!.refundedAt!.getTime(), 1791766800000);
  await assert.rejects(provider.getPaymentEvent({ req: req('invalid') }));
});
