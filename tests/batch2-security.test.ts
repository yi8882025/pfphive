import assert from 'node:assert/strict';
import test from 'node:test';
import {
  safeToolReturn,
  checkoutToolReturn,
} from '../src/shared/lib/tool-return';
import { validCleanupAuthorization } from '../src/shared/lib/internal-auth';
import { passwordResetReady } from '../src/shared/lib/password-reset';
import { parsePaymentResult } from '../src/shared/lib/payment-status';

test('tool return allowlist rejects open redirects and accepts only six-language tool paths', () => {
  for (const value of [
    'https://evil.com',
    '//evil.com',
    'javascript:alert(1)',
    '/\\evil.com',
    '/%2fevil.com',
    '/ghost-mannequin?next=//evil.com',
    '/ghost-mannequin#x',
    '/ghost-mannequin/../admin',
    '/en/ghost-mannequin',
    '/pricing',
    '/ghost-mannequin\n',
    null,
    {},
  ])
    assert.equal(safeToolReturn(value), undefined, String(value));
  for (const locale of ['', '/zh', '/es', '/pt', '/vi', '/ja'])
    for (const tool of [
      'ghost-mannequin',
      'flat-lay',
      'clothes-color-changer',
      'ai-fashion-model',
    ])
      assert.equal(safeToolReturn(`${locale}/${tool}`), `${locale}/${tool}`);
  assert.equal(checkoutToolReturn('{broken'), undefined);
  assert.equal(checkoutToolReturn('{"returnTo":"//evil.com"}'), undefined);
  const paid = {
    status: 'paid',
    credits: 20,
    amount: 499,
    currency: 'usd',
    returnTo: '/flat-lay',
  };
  assert.equal(parsePaymentResult(paid).returnTo, '/flat-lay');
  assert.equal(
    parsePaymentResult({ ...paid, status: 'pending' }).returnTo,
    undefined
  );
});
test('internal cleanup authentication fails closed and reset readiness never exposes secrets', () => {
  const secret = 'a'.repeat(32);
  assert.equal(validCleanupAuthorization(`Bearer ${secret}`, secret), true);
  for (const value of [null, '', secret, `Bearer ${'b'.repeat(32)}`])
    assert.equal(validCleanupAuthorization(value, secret), false);
  assert.equal(validCleanupAuthorization('Bearer short', 'short'), false);
  assert.equal(validCleanupAuthorization('Bearer undefined', undefined), false);
  assert.equal(
    passwordResetReady({
      email_auth_enabled: 'true',
      resend_api_key: 'x',
      resend_sender_email: 'a@b.test',
    }),
    true
  );
  for (const config of [
    {},
    { email_auth_enabled: 'true' },
    {
      email_auth_enabled: 'false',
      resend_api_key: 'x',
      resend_sender_email: 'a@b.test',
    },
  ])
    assert.equal(passwordResetReady(config as Record<string, string>), false);
});
