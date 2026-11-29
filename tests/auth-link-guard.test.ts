import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { type TestContext } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { eq } from 'drizzle-orm';
import { betterAuth } from 'better-auth';

import { getAuthOptions } from '../src/core/auth/config';
import { db } from '../src/core/db';
import {
  account,
  credit,
  session,
  user,
  userEvent,
} from '../src/config/db/schema';
import { grantCreditsForNewUser } from '../src/shared/models/credit';

const baseURL = 'http://localhost:3000';
const password = 'attacker-password-12345';
const request = (path: string, body: object, cookie = '') =>
  new Request(`${baseURL}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });

async function fixture(t: TestContext, configs: Record<string, string> = {}) {
  // Only this local file database is allowed. Never run these writes on a remote DB.
  assert.equal(process.env.DATABASE_PROVIDER, 'sqlite');
  assert.match(process.env.DATABASE_URL || '', /^file:\/private\/tmp\//);
  process.env.INITIAL_CREDITS_ENABLED = 'true';
  process.env.INITIAL_CREDITS_AMOUNT = '12';
  process.env.INITIAL_ROLE_ENABLED = 'false';
  const options = await getAuthOptions({
    email_auth_enabled: 'true',
    google_auth_enabled: 'true',
    github_auth_enabled: 'true',
    google_client_id: 'local-controlled-google',
    google_client_secret: 'local-controlled-secret',
    github_client_id: 'local-controlled-github',
    github_client_secret: 'local-controlled-secret',
    ...configs,
  });
  const auth = betterAuth({
    ...options,
    baseURL,
    trustedOrigins: [baseURL],
    rateLimit: { enabled: false },
  } as any);
  if (process.env.AUTH_LOCAL_HTTP_DEMO === 'true') {
    const originalHandler = auth.handler;
    const server = createServer(async (incoming, outgoing) => {
      const chunks: Buffer[] = [];
      for await (const chunk of incoming) chunks.push(Buffer.from(chunk));
      const response = await originalHandler(
        new Request(`${baseURL}${incoming.url}`, {
          method: incoming.method,
          headers: incoming.headers as Record<string, string>,
          ...(incoming.method === 'POST'
            ? { body: Buffer.concat(chunks) }
            : {}),
        })
      );
      outgoing.statusCode = response.status;
      response.headers.forEach((value, key) => {
        if (key !== 'set-cookie') outgoing.setHeader(key, value);
      });
      outgoing.setHeader('set-cookie', response.headers.getSetCookie());
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address() as { port: number };
    t.after(
      () =>
        new Promise<void>((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve()))
        )
    );
    auth.handler = async (incoming: Request) => {
      const url = new URL(incoming.url);
      return fetch(
        `http://127.0.0.1:${address.port}${url.pathname}${url.search}`,
        {
          method: incoming.method,
          headers: incoming.headers,
          ...(incoming.method === 'POST'
            ? { body: await incoming.text() }
            : {}),
          redirect: 'manual',
        }
      );
    };
    console.log(
      `Local HTTP demo listening on 127.0.0.1:${address.port}; Third-party transport controlled`
    );
  }
  const context = await auth.$context;
  // Stub ONLY the third-party transport. Real auth routes, OAuth state, Drizzle,
  // password verification, session revocation and trial hooks still execute.
  let email = '';
  for (const provider of context.socialProviders) {
    provider.validateAuthorizationCode = async () => ({
      accessToken: 'local-only',
    });
    provider.getUserInfo = async () => ({
      user: {
        id: `${provider.id}-${email}`,
        email,
        name: 'Local third-party owner',
        emailVerified: true,
      },
      data: {},
    });
  }
  const loginSocial = async (targetEmail: string, provider = 'google') => {
    email = targetEmail;
    const start = await auth.handler(
      request('sign-in/social', {
        provider,
        callbackURL: `${baseURL}/settings`,
      })
    );
    assert.equal(start.status, 200, await start.clone().text());
    const { url } = await start.json();
    const state = new URL(url).searchParams.get('state');
    assert.ok(state);
    const cookie = start.headers
      .getSetCookie()
      .map((s) => s.split(';')[0])
      .join('; ');
    const callback = await auth.handler(
      new Request(
        `${baseURL}/api/auth/callback/${provider}?code=local-code&state=${encodeURIComponent(state)}`,
        { headers: { cookie } }
      )
    );
    assert.equal(callback.status, 302, await callback.clone().text());
    assert.equal(callback.headers.get('location'), `${baseURL}/settings`);
    return callback;
  };
  return { auth, loginSocial };
}

for (const [provider, verified] of [
  ['google', false],
  ['google', true],
  ['github', false],
] as const) {
  test(`${verified ? 'verified' : 'unverified'} password signup + real third-party callback (${provider})`, async (t) => {
    const { auth, loginSocial } = await fixture(t);
    const email = `link-${randomUUID()}@example.com`;
    const signup = await auth.handler(
      request('sign-up/email', { email, password, name: 'Pre-registered' })
    );
    assert.equal(signup.status, 200, await signup.clone().text());
    const [original] = await db()
      .select()
      .from(user)
      .where(eq(user.email, email));
    assert.equal(original.emailVerified, false);
    const oldSessions = await db()
      .select()
      .from(session)
      .where(eq(session.userId, original.id));
    assert.ok(
      oldSessions.length,
      'verification-off signup creates a session to revoke'
    );
    if (verified)
      await db()
        .update(user)
        .set({ emailVerified: true })
        .where(eq(user.id, original.id));
    await loginSocial(email, provider);
    const [owner] = await db()
      .select()
      .from(user)
      .where(eq(user.id, original.id));
    const accounts = await db()
      .select()
      .from(account)
      .where(eq(account.userId, original.id));
    assert.equal(owner.emailVerified, true);
    assert.ok(accounts.some((a: any) => a.providerId === provider));
    assert.equal(
      accounts.some((a: any) => a.providerId === 'credential'),
      verified
    );
    const remaining = await db()
      .select()
      .from(session)
      .where(eq(session.userId, original.id));
    assert.equal(
      remaining.some((s: any) =>
        oldSessions.some((old: any) => old.id === s.id)
      ),
      verified
    );
    const passwordLogin = await auth.handler(
      request('sign-in/email', { email, password })
    );
    assert.equal(
      passwordLogin.status,
      verified ? 200 : 401,
      await passwordLogin.clone().text()
    );
    if (!verified) {
      const oldCookie = signup.headers
        .getSetCookie()
        .map((value) => value.split(';')[0])
        .join('; ');
      const oldSession = await auth.handler(
        new Request(`${baseURL}/api/auth/get-session`, {
          headers: { cookie: oldCookie },
        })
      );
      assert.equal(
        await oldSession.json(),
        null,
        'old session cookie must no longer authenticate'
      );
      await loginSocial(email, provider);
      await grantCreditsForNewUser(owner);
      const trials = await db()
        .select()
        .from(credit)
        .where(eq(credit.transactionNo, `trial-${owner.id}`));
      assert.equal(trials.length, 1);
      assert.equal(trials[0].credits, 2);
    }
    console.log(
      JSON.stringify({
        email,
        verifiedBefore: verified,
        verifiedAfter: owner.emailVerified,
        credentialRetained: verified,
        oldSessionsRetained: verified,
        passwordLoginStatus: passwordLogin.status,
      })
    );
  });
}

test('Google-only signup grants one Standard trial exactly once without email auth or a mail provider', async (t) => {
  const { loginSocial } = await fixture(t, {
    email_auth_enabled: 'false',
    github_auth_enabled: 'false',
  });
  const email = `new-google-${randomUUID()}@example.com`;
  await loginSocial(email);
  const [owner] = await db().select().from(user).where(eq(user.email, email));
  assert.equal(owner.emailVerified, true);
  await loginSocial(email);
  const loginEvents: (typeof userEvent.$inferSelect)[] = await db()
    .select()
    .from(userEvent)
    .where(eq(userEvent.userId, owner.id));
  assert.equal(loginEvents.filter((event) => event.kind === 'login').length, 2);
  for (const event of loginEvents.filter((event) =>
    ['signup', 'login'].includes(event.kind)
  ))
    assert.equal(JSON.parse(event.detail!).method, 'google');
  await Promise.all([
    grantCreditsForNewUser(owner),
    grantCreditsForNewUser(owner),
  ]);
  const trials = await db()
    .select()
    .from(credit)
    .where(eq(credit.transactionNo, `trial-${owner.id}`));
  assert.equal(trials.length, 1);
  assert.equal(trials[0].credits, 2);
  console.log(
    JSON.stringify({
      email,
      googleRegistered: true,
      trialGrants: trials.length,
    })
  );
});

test('partial credential cleanup cannot leave old sessions on a retry', async (t) => {
  const { auth, loginSocial } = await fixture(t);
  const email = `retry-${randomUUID()}@example.com`;
  await auth.handler(
    request('sign-up/email', { email, password, name: 'Retry test' })
  );
  const [owner] = await db().select().from(user).where(eq(user.email, email));
  const context = await auth.$context;
  const deleteSessions = context.internalAdapter.deleteSessions;
  context.internalAdapter.deleteSessions = async () => {
    throw new Error('controlled session deletion failure');
  };
  await assert.rejects(loginSocial(email), /localhost:3000\/settings/);
  assert.equal(
    (await db().select().from(account).where(eq(account.userId, owner.id)))
      .length,
    0
  );
  assert.ok(
    (await db().select().from(session).where(eq(session.userId, owner.id)))
      .length > 0
  );
  context.internalAdapter.deleteSessions = deleteSessions;
  const oldSessions = await db()
    .select()
    .from(session)
    .where(eq(session.userId, owner.id));
  await loginSocial(email);
  const remaining = await db()
    .select()
    .from(session)
    .where(eq(session.userId, owner.id));
  assert.equal(
    remaining.some((s: any) => oldSessions.some((old: any) => old.id === s.id)),
    false
  );
  assert.equal(
    (await auth.handler(request('sign-in/email', { email, password }))).status,
    401
  );
  const [verifiedOwner] = await db()
    .select()
    .from(user)
    .where(eq(user.id, owner.id));
  assert.equal(verifiedOwner.emailVerified, true);
  assert.equal(
    (
      await db()
        .select()
        .from(credit)
        .where(eq(credit.transactionNo, `trial-${owner.id}`))
    ).length,
    1
  );
});

test('verification-required signup is recovered by third-party login (Google) without sending an email', async (t) => {
  const { auth, loginSocial } = await fixture(t, {
    email_verification_enabled: 'true',
    resend_api_key: 'local-not-used',
  });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'local-message' }));
  const email = `verification-on-${randomUUID()}@example.com`;
  const signup = await auth.handler(
    request('sign-up/email', { email, password, name: 'Unverified' })
  );
  assert.equal(signup.status, 200);
  const [owner] = await db().select().from(user).where(eq(user.email, email));
  assert.equal(owner.emailVerified, false);
  assert.equal(
    (await db().select().from(session).where(eq(session.userId, owner.id)))
      .length,
    0
  );
  await loginSocial(email);
  const [verified] = await db()
    .select()
    .from(user)
    .where(eq(user.id, owner.id));
  assert.equal(verified.emailVerified, true);
  assert.equal(
    (await auth.handler(request('sign-in/email', { email, password }))).status,
    401
  );
  assert.equal(
    (
      await db()
        .select()
        .from(credit)
        .where(eq(credit.transactionNo, `trial-${owner.id}`))
    ).length,
    1
  );
});

test('a new third-party identity (Google) without a verified email is never promoted or given trial credits', async (t) => {
  const { auth, loginSocial } = await fixture(t);
  const email = `unverified-google-${randomUUID()}@example.com`;
  const context = await auth.$context;
  context.socialProviders.find((p) => p.id === 'google')!.getUserInfo =
    async () => ({
      user: {
        id: `google-${email}`,
        email,
        name: 'Unverified Google',
        emailVerified: false,
      },
      data: {},
    });
  await loginSocial(email);
  const [owner] = await db().select().from(user).where(eq(user.email, email));
  assert.equal(owner.emailVerified, false);
  assert.equal(
    (
      await db()
        .select()
        .from(credit)
        .where(eq(credit.transactionNo, `trial-${owner.id}`))
    ).length,
    0
  );
});

test('a clothing-shop mailbox can retry delivery, verify and receive its trial once', async (t) => {
  const { auth } = await fixture(t, {
    email_verification_enabled: 'true',
    resend_api_key: 'local-only',
    resend_sender_email: 'verify@shop.test',
  });
  const email = `owner-${randomUUID()}@clothing-shop.test`;
  let attempts = 0;
  let link = '';
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.match(String(url), /^https:\/\/api\.resend\.com\/emails/);
    const body = JSON.parse(String(init.body));
    assert.deepEqual(body.to, [email]);
    link = body.html.match(/href="([^"]*verify-email[^"]*)"/)[1].replaceAll('&amp;', '&');
    return ++attempts === 1
      ? Response.json({ name: 'application_error', message: 'Local test rejection' }, { status: 503 })
      : Response.json({ id: 'local-message' });
  });
  const signup = await auth.handler(request('sign-up/email', { email, password, name: 'Shop' }));
  assert.equal(signup.status, 503);
  assert.equal((await signup.json()).code, 'VERIFICATION_DELIVERY_FAILED');
  assert.equal(signup.headers.get('set-cookie'), null);
  const [owner] = await db().select().from(user).where(eq(user.email, email));
  const grants = () => db().select().from(credit).where(eq(credit.transactionNo, `trial-${owner.id}`));
  assert.equal((await grants()).length, 0);
  const send = () => auth.handler(request('send-verification-email', { email, callbackURL: '/flat-lay' }));
  assert.equal((await send()).status, 200);
  assert.equal(attempts, 2);
  assert.equal((await auth.handler(new Request(link))).status, 302);
  assert.equal((await auth.handler(request('sign-in/email', { email, password }))).status, 200);
  await auth.handler(new Request(link));
  assert.equal((await grants()).length, 1);
});
