import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAcquisitionSource,
  getSignupMethod,
} from '../src/shared/lib/acquisition';
import { reportPendingSignup } from '../src/shared/lib/signup-analytics';

test('captures tagged, search, referral and unknown sources without confusing internal navigation', () => {
  const url = 'https://shop.test/';
  assert.equal(
    getAcquisitionSource(url + '?utm_source=newsletter', 'https://google.com/'),
    'newsletter'
  );
  assert.equal(
    getAcquisitionSource(url, 'https://www.google.co.uk/search?q=coat'),
    'google'
  );
  assert.equal(
    getAcquisitionSource(url, 'https://www.bing.com/search'),
    'bing'
  );
  assert.equal(
    getAcquisitionSource(url, 'https://example.org/article'),
    'example.org'
  );
  assert.equal(getAcquisitionSource(url, ''), 'direct_or_unknown');
  assert.equal(getAcquisitionSource(url, 'https://shop.test/pricing'), '');
  assert.equal(
    getAcquisitionSource(url, 'https://google.com.evil.test/'),
    'google.com.evil.test'
  );
});

test('signup methods distinguish email, OAuth and one tap', () => {
  assert.equal(getSignupMethod('/sign-up/email'), 'email');
  assert.equal(getSignupMethod('/callback/google', 'google'), 'google');
  assert.equal(getSignupMethod('/one-tap/callback'), 'google');
});

test('reports new signup once, clears marker, ignores repeat login and tolerates blocked storage', () => {
  let cookie = 'signup_event=nonce-one%3Agoogle';
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      get cookie() {
        return cookie;
      },
      set cookie(value: string) {
        cookie = value.includes('1970') ? '' : value;
      },
    },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key),
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  const events: unknown[][] = [];
  const send = (...args: unknown[]) => {
    events.push(args);
  };
  reportPendingSignup('G-TEST', send);
  assert.deepEqual(events, [
    ['event', 'sign_up', { method: 'google', send_to: 'G-TEST' }],
  ]);
  assert.equal(cookie, '');
  reportPendingSignup('G-TEST', send);
  cookie = 'signup_event=nonce-one:google';
  reportPendingSignup('G-TEST', send);
  assert.equal(events.length, 1);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked');
    },
  });
  cookie = 'signup_event=nonce-two:email';
  reportPendingSignup('G-TEST', send);
  assert.equal(events.length, 2);
  cookie = 'signup_event=invalid:unknown';
  reportPendingSignup('G-TEST', send);
  assert.equal(events.length, 2);
  delete (globalThis as any).document;
  delete (globalThis as any).localStorage;
});

test('real auth signup persists source and sets event marker; later login does not', async () => {
  const { betterAuth } = await import('better-auth');
  const { memoryAdapter } = await import('better-auth/adapters/memory');
  const { getAuthOptions } = await import('../src/core/auth/config');
  // This fixture explicitly exercises the optional email mode; production is Google-only.
  const options = await getAuthOptions({
    google_analytics_id: 'G-TEST',
    email_auth_enabled: 'true',
  });
  const memory = { user: [], session: [], account: [], verification: [] };
  const auth = betterAuth({
    ...options,
    database: memoryAdapter(memory),
    baseURL: 'http://localhost:3000',
    secret: 'local-analytics-test-secret-at-least-32-characters',
    trustedOrigins: ['http://localhost:3000'],
    rateLimit: { enabled: false },
  } as any);
  const request = (path: string, body: object) =>
    new Request('http://localhost:3000/api/auth/' + path, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: 'utm_source=google',
      },
      body: JSON.stringify(body),
    });
  const signup = await auth.handler(
    request('sign-up/email', {
      name: 'Test',
      email: 'analytics-test@example.com',
      password: 'test-password-12345',
    })
  );
  assert.equal(signup.status, 200, await signup.clone().text());
  assert.match(
    signup.headers.get('set-cookie') || '',
    /signup_event=[^;]+(?:%3A|:)email/
  );
  assert.equal((memory.user[0] as any).utmSource, 'google');
  const login = await auth.handler(
    request('sign-in/email', {
      email: 'analytics-test@example.com',
      password: 'test-password-12345',
    })
  );
  assert.equal(login.status, 200);
  assert.doesNotMatch(login.headers.get('set-cookie') || '', /signup_event=/);
});
