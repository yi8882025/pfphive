import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import test from 'node:test';
import { betterAuth } from 'better-auth';
import { eq } from 'drizzle-orm';

import { db } from '../src/core/db';
import {
  account,
  credit,
  permission,
  role,
  rolePermission,
  session,
  user,
  userRole,
} from '../src/config/db/schema';
import { getAuthOptions } from '../src/core/auth/config';
import { getAdminPasswordAuthOptions } from '../src/core/auth/admin-password';
import { POST } from '../src/app/api/admin/sign-in/route';

const origin = 'http://localhost:3000';
const password = 'Local-only-admin-password-2026';
const request = (
  body: unknown,
  ip: string,
  requestOrigin: string | null = origin,
  cookie = '',
) =>
  new Request(`${origin}/api/admin/sign-in`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
      ...(requestOrigin ? { origin: requestOrigin } : {}),
      cookie,
    },
    body: JSON.stringify(body),
  });

test('isolated administrator password flow preserves Google-only and existing authorization', async (t) => {
  assert.equal(process.env.DATABASE_PROVIDER, 'sqlite');
  assert.match(process.env.DATABASE_URL || '', /^file:\/private\/tmp\//);
  process.env.EMAIL_AUTH_ENABLED = 'false';
  process.env.GOOGLE_AUTH_ENABLED = 'true';
  const adminOptions = await getAdminPasswordAuthOptions({
    email_auth_enabled: 'false',
  });
  assert.equal(adminOptions.emailAndPassword.enabled, true);
  assert.equal(adminOptions.emailAndPassword.disableSignUp, true);
  const auth = betterAuth(adminOptions as any);
  const context = await auth.$context;
  const hash = await context.password.hash(password);
  const fixtures: Record<string, { id: string; email: string }> = {};
  for (const kind of ['admin', 'ordinary', 'expired', 'disabled']) {
    const id = randomUUID();
    fixtures[kind] = { id, email: `qa-${kind}-${id}@example.test` };
    await db()
      .insert(user)
      .values({ ...fixtures[kind], name: `QA ${kind}`, emailVerified: true });
    await db().insert(account).values({
      id: randomUUID(),
      userId: id,
      accountId: id,
      providerId: 'credential',
      password: hash,
    });
    if (kind === 'ordinary') continue;
    const roleId = randomUUID();
    const permissionId = randomUUID();
    const code = kind === 'admin' ? '*' : 'admin.access';
    await db()
      .insert(role)
      .values({
        id: roleId,
        name: `qa-${roleId}`,
        title: 'QA administrator',
        status: kind === 'disabled' ? 'disabled' : 'active',
      });
    // Reuse the same actual permission record, as in the application.
    const existing = await db()
      .select()
      .from(permission)
      .where(eq(permission.code, code));
    if (!existing.length)
      await db().insert(permission).values({
        id: permissionId,
        code,
        resource: 'admin',
        action: 'access',
        title: 'Administrator access',
      });
    await db()
      .insert(rolePermission)
      .values({
        id: randomUUID(),
        roleId,
        permissionId: existing[0]?.id || permissionId,
      });
    await db()
      .insert(userRole)
      .values({
        id: randomUUID(),
        userId: id,
        roleId,
        ...(kind === 'expired'
          ? { expiresAt: new Date(Date.now() - 60_000) }
          : {}),
      });
  }
  const before = {
    users: await db().select().from(user),
    accounts: await db().select().from(account),
    credits: await db().select().from(credit),
    roles: await db().select().from(userRole),
  };
  let ip = 30;
  await t.test(
    'wrong passwords, unknown users, ordinary users and expired/disabled roles receive no cookie or session',
    async () => {
      for (const body of [
        { email: fixtures.admin.email, password: 'incorrect-password' },
        { email: 'unknown@example.test', password },
        ...['ordinary', 'expired', 'disabled'].map((kind) => ({
          email: fixtures[kind].email,
          password,
        })),
      ]) {
        const res = await POST(request(body, `203.0.120.${ip++}`));
        assert.equal(res.status, 401, JSON.stringify(await res.clone().json()));
        assert.equal(res.headers.get('set-cookie'), null);
        assert.equal((await db().select().from(session)).length, 0);
      }
    },
  );
  await t.test(
    'existing administrator password issues a normal cookie and the standard session endpoint accepts it',
    async () => {
      const res = await POST(
        request(
          {
            email: ` ${fixtures.admin.email.toUpperCase()} `,
            password,
            locale: 'zh',
            callbackURL: 'https://evil.example/',
          },
          '203.0.120.50',
        ),
      );
      assert.equal(res.status, 200, JSON.stringify(await res.clone().json()));
      assert.equal(res.headers.get('cache-control'), 'private, no-store');
      const cookies = res.headers
        .getSetCookie()
        .map((value) => value.split(';')[0])
        .join('; ');
      assert.match(cookies, /better-auth.session_token=/);
      assert.match(res.headers.get('set-cookie') || '', /HttpOnly/i);
      assert.equal((await res.json()).url, '/zh/admin');
      const publicAuth = betterAuth(
        (await getAuthOptions({ email_auth_enabled: 'false' })) as any,
      );
      const sessionRes = await publicAuth.handler(
        new Request(`${origin}/api/auth/get-session`, {
          headers: { cookie: cookies, 'x-forwarded-for': '203.0.120.51' },
        }),
      );
      assert.equal((await sessionRes.json()).user.id, fixtures.admin.id);
      assert.equal((await db().select().from(session)).length, 1);
    },
  );
  await t.test(
    'cross-origin, missing-origin, oversized, malformed and wrong-content-type requests fail without a cookie',
    async () => {
      for (const res of [
        await POST(
          request(
            { email: fixtures.admin.email, password },
            '203.0.120.60',
            'https://evil.example',
          ),
        ),
        await POST(
          request(
            { email: fixtures.admin.email, password },
            '203.0.120.61',
            null,
          ),
        ),
        await POST(
          request(
            { email: fixtures.admin.email, password: 'a'.repeat(9000) },
            '203.0.120.62',
          ),
        ),
        await POST(request(null, '203.0.120.63')),
        await POST(
          new Request(`${origin}/api/admin/sign-in`, {
            method: 'POST',
            headers: { origin, 'content-type': 'application/json' },
            body: '{broken',
          }),
        ),
        await POST(
          new Request(`${origin}/api/admin/sign-in`, {
            method: 'POST',
            headers: { origin, 'content-type': 'text/plain' },
            body: '{}',
          }),
        ),
      ]) {
        assert(res.status >= 400);
        assert.equal(res.headers.get('set-cookie'), null);
      }
    },
  );
  await t.test('public password login and signup remain disabled', async () => {
    const publicOptions = await getAuthOptions({ email_auth_enabled: 'false' });
    assert.equal(publicOptions.emailAndPassword.enabled, false);
    const publicAuth = betterAuth(publicOptions as any);
    for (const path of ['sign-in/email', 'sign-up/email']) {
      const req = new Request(`${origin}/api/auth/${path}`, {
        method: 'POST',
        headers: {
          origin,
          'content-type': 'application/json',
          'x-forwarded-for': `203.0.120.${ip++}`,
        },
        body: JSON.stringify({
          email: fixtures.admin.email,
          password,
          name: 'QA',
        }),
      });
      const res = await publicAuth.handler(req);
      assert.equal(res.status, 400);
      assert.equal(res.headers.get('set-cookie'), null);
    }
  });
  await t.test(
    'password attempts remain limited across new auth instances and cookie rotation',
    async () => {
      for (let i = 0; i < 5; i++)
        assert.equal(
          (
            await POST(
              request(
                { email: fixtures.admin.email, password: 'wrong-password' },
                '203.0.120.80',
                origin,
                `nonce=${i}`,
              ),
            )
          ).status,
          401,
        );
      assert.equal(
        (
          await POST(
            request(
              { email: fixtures.admin.email, password },
              '203.0.120.80',
              origin,
              'nonce=changed',
            ),
          )
        ).status,
        429,
      );
    },
  );
  await t.test(
    'no accounts, credentials, balances or roles were modified',
    async () => {
      assert.deepEqual(await db().select().from(user), before.users);
      assert.deepEqual(await db().select().from(account), before.accounts);
      assert.deepEqual(await db().select().from(credit), before.credits);
      assert.deepEqual(await db().select().from(userRole), before.roles);
    },
  );
  if (process.env.ADMIN_LOGIN_FIXTURE_OUT)
    writeFileSync(
      process.env.ADMIN_LOGIN_FIXTURE_OUT,
      JSON.stringify({
        databaseUrl: process.env.DATABASE_URL,
        admin: fixtures.admin,
        ordinary: fixtures.ordinary,
        password,
      }),
      { mode: 0o600 },
    );
});
