import assert from 'node:assert/strict';
import test from 'node:test';
import { canCheckApplePay } from '../src/shared/lib/apple-pay';

test('native Apple Pay discovery fails closed for insecure, unsupported, disabled and throwing environments', () => {
  assert.equal(
    canCheckApplePay({
      isSecureContext: false,
      ApplePaySession: { canMakePayments: () => true },
    }),
    false
  );
  assert.equal(canCheckApplePay({ isSecureContext: true }), false);
  assert.equal(
    canCheckApplePay({
      isSecureContext: true,
      ApplePaySession: { canMakePayments: () => false },
    }),
    false
  );
  assert.equal(
    canCheckApplePay({
      isSecureContext: true,
      ApplePaySession: {
        canMakePayments: () => {
          throw new Error('blocked');
        },
      },
    }),
    false
  );
  assert.equal(
    canCheckApplePay({
      isSecureContext: true,
      ApplePaySession: { canMakePayments: () => true },
    }),
    true
  );
});

test('iOS browsers without the native API defer to Stripe, while Android and ordinary desktops stay hidden', () => {
  assert.equal(
    canCheckApplePay({
      isSecureContext: true,
      navigator: { userAgent: 'iPhone CriOS' },
    }),
    true
  );
  assert.equal(
    canCheckApplePay({
      isSecureContext: true,
      navigator: { platform: 'MacIntel', maxTouchPoints: 5 },
    }),
    true
  );
  assert.equal(
    canCheckApplePay({
      isSecureContext: true,
      navigator: { userAgent: 'Android' },
    }),
    false
  );
  assert.equal(
    canCheckApplePay({
      isSecureContext: true,
      navigator: { platform: 'MacIntel', maxTouchPoints: 0 },
    }),
    false
  );
  assert.equal(
    canCheckApplePay({
      isSecureContext: true,
      ApplePaySession: { canMakePayments: () => false },
      navigator: { userAgent: 'iPhone' },
    }),
    false
  );
});
