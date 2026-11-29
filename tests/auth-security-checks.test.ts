import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { eq } from 'drizzle-orm';

import { getAuthOptions } from '../src/core/auth/config';
import { db } from '../src/core/db';
import {
  permission,
  role,
  rolePermission,
  user,
  userRole,
} from '../src/config/db/schema';
import {
  isReservedInitialRole,
  isAdminPermission,
} from '../src/shared/lib/initial-role';
import { enforceMinIntervalRateLimit } from '../src/shared/lib/rate-limit';
import {
  validatePublicUploads,
  PUBLIC_UPLOAD_MAX_BYTES,
} from '../src/shared/lib/upload-limits';
import { saveConfigs } from '../src/shared/models/config';
import { grantRoleForNewUser } from '../src/shared/services/rbac';

test('session limiter survives cookie deletion and rotation and scopes by IP', () => {
  globalThis.__minIntervalRateLimitStore = new Map();
  const req = (cookie: string, ip = '203.0.113.1') =>
    new Request('http://localhost/api/auth/get-session', {
      headers: { cookie, 'x-forwarded-for': ip },
    });
  const opts = { intervalMs: 60000 };
  assert.equal(enforceMinIntervalRateLimit(req('a=1'), opts), null);
  assert.equal(enforceMinIntervalRateLimit(req(''), opts)?.status, 429);
  assert.equal(enforceMinIntervalRateLimit(req('a=2'), opts)?.status, 429);
  assert.equal(enforceMinIntervalRateLimit(req('', '203.0.113.2'), opts), null);
});

test('real auth login, signup and verification-email limit by IP despite changing cookies', async () => {
  const options = await getAuthOptions({});
  const auth = betterAuth({
    ...options,
    database: memoryAdapter({
      user: [],
      account: [],
      session: [],
      verification: [],
    }),
    baseURL: 'http://localhost:3000',
    trustedOrigins: ['http://localhost:3000'],
  } as any);
  for (const [index, [path, max]] of Object.entries([
    ['sign-in/email', 5],
    ['sign-up/email', 5],
    ['send-verification-email', 3],
    ['request-password-reset', 3],
    ['forget-password', 3],
    ['reset-password', 5],
  ] as const)) {
    const makeRequest = (cookie: string, ip: string) =>
      new Request(`http://localhost:3000/api/auth/${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie,
          'x-forwarded-for': ip,
        },
        // Invalid payload keeps this test from creating users or sending emails.
        body: '{}',
      });
    const ip = `203.0.113.${Number(index) + 10}`;
    for (let i = 0; i < max; i++) {
      assert.notEqual(
        (await auth.handler(makeRequest(`nonce=${i}`, ip))).status,
        429
      );
    }
    assert.equal((await auth.handler(makeRequest('', ip))).status, 429, path);
    assert.equal(
      (await auth.handler(makeRequest('nonce=changed', ip))).status,
      429,
      path
    );
    assert.notEqual(
      (await auth.handler(makeRequest('', `203.0.114.${Number(index) + 10}`)))
        .status,
      429
    );
  }
});

test('social sign-in and callbacks retain default limits outside the email rules', async () => {
  const options = await getAuthOptions({});
  assert.equal(options.rateLimit.window, 10);
  assert.equal(options.rateLimit.max, 100);
  assert.deepEqual(Object.keys(options.rateLimit.customRules), [
    '/sign-in/email',
    '/sign-up/email',
    '/send-verification-email',
    '/request-password-reset',
    '/forget-password',
    '/reset-password',
  ]);
  const auth = betterAuth({
    ...options,
    database: memoryAdapter({
      user: [],
      account: [],
      session: [],
      verification: [],
    }),
    baseURL: 'http://localhost:3000',
    trustedOrigins: ['http://localhost:3000'],
  } as any);
  const request = (path: string, method: string) =>
    new Request(`http://localhost:3000/api/auth/${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '203.0.115.20',
      },
      ...(method === 'POST' ? { body: '{}' } : {}),
    });
  // Invalid input exercises the real limiter without contacting an OAuth provider.
  for (let i = 0; i < 3; i++) {
    assert.notEqual(
      (await auth.handler(request('sign-in/social', 'POST'))).status,
      429
    );
  }
  assert.equal(
    (await auth.handler(request('sign-in/social', 'POST'))).status,
    429
  );
  // Neither the three email rules nor the default sign-in special rule matches callbacks.
  for (const provider of ['google', 'github']) {
    for (let i = 0; i < 100; i++) {
      assert.notEqual(
        (await auth.handler(request(`callback/${provider}`, 'GET'))).status,
        429
      );
    }
    assert.equal(
      (await auth.handler(request(`callback/${provider}`, 'GET'))).status,
      429
    );
  }
});

test('public upload batches reject count, per-file size, total size, and non-file entries', async () => {
  const file = (bytes = 1, type = 'image/png') =>
    new File([new Uint8Array(bytes)], 'test.png', { type });
  assert.equal(await validatePublicUploads([]), null);
  assert.equal(
    await validatePublicUploads(Array.from({ length: 6 }, () => file())),
    null
  );
  assert.equal(
    await validatePublicUploads([file(PUBLIC_UPLOAD_MAX_BYTES + 1)]),
    null
  );
  assert.equal(
    await validatePublicUploads([
      file(PUBLIC_UPLOAD_MAX_BYTES),
      file(PUBLIC_UPLOAD_MAX_BYTES),
      file(),
    ]),
    null
  );
  assert.equal(await validatePublicUploads(['not a file']), null);
  assert.equal(await validatePublicUploads([file(0)]), null);
  assert.equal(await validatePublicUploads([file(1, 'text/plain')]), null);
});

test('initial roles reject reserved names and custom roles with admin permissions, at save and signup', async () => {
  for (const name of [
    'admin',
    ' ADMIN ',
    'super_admin',
    'Super-Admin',
    'superadmin',
  ]) {
    assert.equal(isReservedInitialRole(name), true);
    await assert.rejects(
      saveConfigs({ initial_role_name: name }),
      /initial_role_admin_forbidden/
    );
  }
  assert.equal(isReservedInitialRole('user'), false);
  assert.equal(isAdminPermission('*'), true);
  assert.equal(isAdminPermission('admin.users.read'), true);
  assert.equal(isAdminPermission('apparel.generate'), false);
  assert.equal(process.env.DATABASE_PROVIDER, 'sqlite');
  assert.match(process.env.DATABASE_URL || '', /^file:\/private\/tmp\//);
  const id = randomUUID();
  await db()
    .insert(role)
    .values({
      id,
      name: `unsafe-${id}`,
      title: 'Unsafe test',
      status: 'active',
    });
  await db()
    .insert(permission)
    .values({
      id,
      code: `admin.test.${id}`,
      resource: 'test',
      action: 'read',
      title: 'Test',
    });
  await db()
    .insert(rolePermission)
    .values({ id, roleId: id, permissionId: id });
  await assert.rejects(
    saveConfigs({ initial_role_name: `unsafe-${id}` }),
    /initial_role_admin_forbidden/
  );
  const [owner] = await db()
    .insert(user)
    .values({ id, email: `role-${id}@example.com`, name: 'Local role test' })
    .returning();
  process.env.INITIAL_ROLE_ENABLED = 'true';
  process.env.INITIAL_ROLE_NAME = `unsafe-${id}`;
  await grantRoleForNewUser(owner);
  assert.equal(
    (await db().select().from(userRole).where(eq(userRole.userId, id))).length,
    0
  );
  process.env.INITIAL_ROLE_NAME = 'admin';
  await grantRoleForNewUser(owner);
  assert.equal(
    (await db().select().from(userRole).where(eq(userRole.userId, id))).length,
    0
  );
  delete process.env.INITIAL_ROLE_ENABLED;
  delete process.env.INITIAL_ROLE_NAME;
});

test('Google-only auth rejects direct email signup and login without creating users or sessions', async () => {
  for (const emailFlag of [undefined, 'false']) {
    const records = { user: [], account: [], session: [], verification: [] };
    const options = await getAuthOptions({
      ...(emailFlag === undefined ? {} : { email_auth_enabled: emailFlag }),
      google_auth_enabled: 'true',
      google_client_id: 'controlled-google',
      google_client_secret: 'controlled-secret',
      github_auth_enabled: 'false',
      github_client_id: 'leftover-github',
      github_client_secret: 'leftover-secret',
    });
    assert.equal(options.emailAndPassword.enabled, false);
    assert.deepEqual(Object.keys(options.socialProviders), ['google']);
    const auth = betterAuth({
      ...options,
      database: memoryAdapter(records),
      baseURL: 'http://localhost:3000',
      trustedOrigins: ['http://localhost:3000'],
      rateLimit: { enabled: false },
    } as any);
    for (const path of ['sign-up/email', 'sign-in/email']) {
      const response = await auth.handler(
        new Request(`http://localhost:3000/api/auth/${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            email: 'disabled@example.com',
            password: 'local-only-password123',
            name: 'Local disabled account',
          }),
        })
      );
      assert.ok(response.status >= 400, `${path} must reject`);
      assert.equal(response.headers.get('set-cookie'), null);
    }
    assert.equal(records.user.length, 0);
    assert.equal(records.account.length, 0);
    assert.equal(records.session.length, 0);
  }
});
