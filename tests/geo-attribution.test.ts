import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import {
  getAcquisitionSource,
  normalizeAcquisitionSource,
} from '../src/shared/lib/acquisition';
import { getAdminAnalytics } from '../src/shared/models/admin-analytics';
import * as schema from '../src/config/db/schema.sqlite';
import { reportPendingSignup } from '../src/shared/lib/signup-analytics';
import { reportVerifiedPurchase } from '../src/shared/lib/purchase-analytics';

test('AI UTM and referrer aliases agree, explicit campaign wins, lookalikes and ordinary search stay distinct', () => {
  const root = 'https://shop.test/ghost-mannequin';
  const aliases = {
    'chatgpt.com': ['chatgpt', 'chatgpt.com', 'chat.openai.com'],
    'perplexity.ai': ['perplexity', 'perplexity.ai'],
    copilot: ['copilot', 'copilot.microsoft.com'],
    gemini: ['gemini', 'gemini.google.com', 'bard.google.com'],
  };
  for (const [canonical, names] of Object.entries(aliases))
    for (const name of names) {
      assert.equal(
        getAcquisitionSource(
          `${root}?utm_source=${name.toUpperCase()}`,
          'https://google.com/'
        ),
        canonical
      );
      if (name.includes('.'))
        assert.equal(
          getAcquisitionSource(root, `https://${name}/?private=query`),
          canonical
        );
    }
  assert.equal(
    getAcquisitionSource(
      `${root}?utm_source=newsletter`,
      'https://chatgpt.com/'
    ),
    'newsletter'
  );
  assert.equal(getAcquisitionSource(root, 'https://www.bing.com/'), 'bing');
  assert.equal(getAcquisitionSource(root, 'https://www.google.com/'), 'google');
  for (const host of [
    'chatgpt.com.evil.test',
    'perplexity.ai.evil.test',
    'copilot.microsoft.com.evil.test',
    'gemini.google.com.evil.test',
  ])
    assert.equal(getAcquisitionSource(root, `https://${host}/`), host);
  assert.equal(getAcquisitionSource(root, 'https://shop.test/pricing'), '');
  assert.equal(getAcquisitionSource(root, 'https://checkout.stripe.com/'), '');
  assert.equal(getAcquisitionSource(root, ''), 'direct_or_unknown');
  assert.equal(normalizeAcquisitionSource(' ChatGPT.COM '), 'chatgpt.com');
});

test('AI acquisition counts distinct production payers without a funnel prerequisite and excludes refunds/test/unknown/future payments', async () => {
  const dir = await mkdtemp(`${tmpdir()}/geo-attribution-`);
  const client = createClient({ url: `file:${dir}/test.db` });
  const database = drizzle(client);
  const now = new Date('2026-11-06T10:00:00Z');
  try {
    await migrate(database, { migrationsFolder: 'src/config/db/migrations' });
    const sources = [
      'chatgpt.com',
      'ChatGPT',
      'chat.openai.com',
      'perplexity.ai',
      'copilot.microsoft.com',
      'gemini.google.com',
      'chatgpt.com',
    ];
    for (const [i, source] of sources.entries()) {
      await database.insert(schema.user).values({
        id: `geo-${i}`,
        name: 'Fixture',
        email: `geo-${i}@example.invalid`,
        utmSource: source,
        emailVerified: false,
        locale: i === 1 ? 'zh' : 'en',
        createdAt: i === 6 ? new Date('2025-01-01') : new Date('2026-11-05'),
        updatedAt: now,
      });
      for (let j = 0; j < 2; j++)
        await database.insert(schema.order).values({
          id: `geo-${i}-${j}`,
          orderNo: `geo-${i}-${j}`,
          userId: `geo-${i}`,
          status: i === 2 ? 'refunded' : 'paid',
          paymentEnvironment: i === 3 ? 'test' : i === 4 ? null : 'prod',
          paidAt: i === 5 ? new Date('2026-12-01') : new Date('2026-11-06'),
          amount: 299,
          currency: 'usd',
          paymentProvider: 'fixture',
          checkoutInfo: '{}',
          createdAt: new Date('2026-11-05'),
          updatedAt: now,
        });
    }
    const data = await getAdminAnalytics({}, database, now, 'sqlite');
    assert.deepEqual(data.aiAcquisition, [
      { source: 'chatgpt.com', registered: 3, paid: 2 },
      { source: 'perplexity.ai', registered: 1, paid: 0 },
      { source: 'copilot', registered: 1, paid: 0 },
      { source: 'gemini', registered: 1, paid: 0 },
    ]);
    assert.equal(data.funnel.paid, 0);
    const en = await getAdminAnalytics(
      { language: 'en' },
      database,
      now,
      'sqlite'
    );
    assert.deepEqual(en.aiAcquisition[0], {
      source: 'chatgpt.com',
      registered: 2,
      paid: 1,
    });
    const exact = await getAdminAnalytics(
      { source: 'chatgpt.com' },
      database,
      now,
      'sqlite'
    );
    assert.deepEqual(exact.aiAcquisition[0], {
      source: 'chatgpt.com',
      registered: 1,
      paid: 1,
    });
  } finally {
    client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('Plausible-only conversions and GA use separate markers/deduplication', () => {
  const cookies = new Map([
    ['signup_event', 'same-nonce:google'],
    ['plausible_signup_event', 'same-nonce:google'],
  ]);
  const saved = new Map();
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      get cookie() {
        return [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
      },
      set cookie(v: string) {
        const [k, value] = v.split(';')[0].split('=');
        if (v.includes('1970')) cookies.delete(k);
        else cookies.set(k, value);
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
  const calls: unknown[][] = [];
  const send = (...args: unknown[]) => {
    calls.push(args);
  };
  try {
    reportPendingSignup('plausible', send, 'plausible_signup_event');
    assert.equal(calls.length, 1);
    assert(cookies.has('signup_event'));
    reportPendingSignup('G-GEO', send);
    assert.equal(calls.length, 2);
    reportPendingSignup('plausible', send, 'plausible_signup_event');
    assert.equal(calls.length, 2);
    const p = {
      transaction_id: 'geo-paid',
      value: 2.99,
      currency: 'USD',
      item_id: 'starter',
    };
    assert(reportVerifiedPurchase(p, 'plausible', send));
    assert(reportVerifiedPurchase(p, 'G-GEO', send));
    assert(!reportVerifiedPurchase(p, 'plausible', send));
    assert(!reportVerifiedPurchase(p, 'G-GEO', send));
  } finally {
    delete (globalThis as any).document;
    delete (globalThis as any).localStorage;
  }
});

test('real signup hook stores canonical AI source and emits a Plausible marker with GA disabled', async () => {
  const { betterAuth } = await import('better-auth');
  const { memoryAdapter } = await import('better-auth/adapters/memory');
  const { getAuthOptions } = await import('../src/core/auth/config');
  const options = await getAuthOptions({
    email_auth_enabled: 'true',
    plausible_domain: 'shop.test',
    plausible_src: 'https://plausible.io/js/script.js',
  });
  const memory = { user: [], session: [], account: [], verification: [] };
  const auth = betterAuth({
    ...options,
    database: memoryAdapter(memory),
    baseURL: 'http://localhost:3000',
    secret: 'local-geo-test-secret-at-least-32-characters',
    trustedOrigins: ['http://localhost:3000'],
    rateLimit: { enabled: false },
  } as any);
  const r = await auth.handler(
    new Request('http://localhost:3000/api/auth/sign-up/email', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: 'utm_source=ChatGPT.com',
      },
      body: JSON.stringify({
        name: 'Geo fixture',
        email: 'geo-signup@example.invalid',
        password: 'fixture-password-12345',
      }),
    })
  );
  assert.equal(r.status, 200, await r.clone().text());
  assert.equal((memory.user[0] as any).utmSource, 'chatgpt.com');
  assert.match(r.headers.get('set-cookie') || '', /plausible_signup_event=/);
  assert.doesNotMatch(
    r.headers.get('set-cookie') || '',
    /(?:^|, )signup_event=/
  );
});
