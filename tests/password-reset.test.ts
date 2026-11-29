import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { betterAuth } from 'better-auth';
import { eq } from 'drizzle-orm';
import { getAuthOptions } from '../src/core/auth/config';
import { db } from '../src/core/db';
import { account, user, verification } from '../src/config/db/schema';
import { EmailManager } from '../src/extensions/email';

(globalThis as any).React = React;
const baseURL = 'http://localhost:3000';
const req = (path: string, body: object, cookie = '') =>
  new Request(`${baseURL}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: baseURL, cookie },
    body: JSON.stringify(body),
  });
const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((s) => s.split(';')[0])
    .join('; ');

test('real SQLite auth: registration, mocked email, reset expiry/reuse, session revocation and OAuth-only guard', async (t) => {
  assert.equal(process.env.DATABASE_PROVIDER, 'sqlite');
  assert.match(
    process.env.DATABASE_URL || '',
    /^file:\/private\/tmp\/ghost-batch2-20261114\//
  );
  const mails: string[] = [];
  let deliveryFails = false;
  t.mock.method(EmailManager.prototype, 'sendEmail', async (message: any) => {
    mails.push(renderToStaticMarkup(message.react));
    return { success: !deliveryFails, provider: 'local-mock' };
  });
  const options = await getAuthOptions({
    email_auth_enabled: 'true',
    email_verification_enabled: 'true',
    resend_api_key: 'mock-only',
    resend_sender_email: 'local@example.test',
  });
  const auth = betterAuth({
    ...options,
    baseURL,
    trustedOrigins: [baseURL],
    rateLimit: { enabled: false },
  } as any);
  const email = `reset-${randomUUID()}@example.test`;
  const password = 'Old-password-12345';
  const signup = await auth.handler(
    req('sign-up/email', { email, password, name: 'Local reset test' })
  );
  assert.equal(signup.status, 200, await signup.clone().text());
  const verifyLink = mails[0]
    .match(/href="([^"]*verify-email[^" ]*)"/)?.[1]
    .replaceAll('&amp;', '&');
  assert.ok(verifyLink);
  await auth.handler(new Request(verifyLink));
  const login = await auth.handler(req('sign-in/email', { email, password }));
  assert.equal(login.status, 200, await login.clone().text());
  const oldCookie = cookieOf(login);
  const session = () =>
    auth.handler(
      new Request(`${baseURL}/api/auth/get-session`, {
        headers: { cookie: oldCookie },
      })
    );
  assert.ok((await (await session()).json())?.user);
  await auth.handler(req('sign-out', {}, oldCookie));
  const secondLogin = await auth.handler(
    req('sign-in/email', { email, password })
  );
  const secondCookie = cookieOf(secondLogin);
  const resetRequest = () =>
    auth.handler(
      req('request-password-reset', {
        email,
        redirectTo: `${baseURL}/reset-password`,
      })
    );
  const known = await resetRequest();
  const unknown = await auth.handler(
    req('request-password-reset', {
      email: `unknown-${randomUUID()}@example.test`,
      redirectTo: `${baseURL}/reset-password`,
    })
  );
  assert.equal(known.status, unknown.status);
  assert.deepEqual(await known.json(), await unknown.json());
  const getToken = () => mails.at(-1)!.match(/reset-password\/([^?" ]+)/)?.[1];
  const token = getToken();
  assert.ok(token);
  const [verificationRow] = await db()
    .select()
    .from(verification)
    .where(eq(verification.identifier, `reset-password:${token}`));
  assert.ok(verificationRow.expiresAt.getTime() <= Date.now() + 3600_000);
  await db()
    .update(verification)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(verification.id, verificationRow.id));
  assert.equal(
    (
      await auth.handler(
        req('reset-password', { token, newPassword: 'New-password-12345' })
      )
    ).status,
    400
  );
  await resetRequest();
  const freshToken = getToken();
  assert.ok(freshToken);
  assert.equal(
    (
      await auth.handler(
        req('reset-password', {
          token: freshToken,
          newPassword: 'New-password-12345',
        })
      )
    ).status,
    200
  );
  assert.equal(
    (
      await auth.handler(
        req('reset-password', {
          token: freshToken,
          newPassword: 'Reuse-password-12345',
        })
      )
    ).status,
    400
  );
  assert.equal(
    await (
      await auth.handler(
        new Request(`${baseURL}/api/auth/get-session`, {
          headers: { cookie: secondCookie },
        })
      )
    ).json(),
    null
  );
  assert.equal(
    (await auth.handler(req('sign-in/email', { email, password }))).status,
    401
  );
  assert.equal(
    (
      await auth.handler(
        req('sign-in/email', { email, password: 'New-password-12345' })
      )
    ).status,
    200
  );
  deliveryFails = true;
  assert.deepEqual(await (await resetRequest()).json(), { status: true });
  deliveryFails = false;
  // A Google-only account has no credential. Even obtaining its token from the
  // local test database must not permit adding a password through reset.
  const id = randomUUID(),
    googleEmail = `google-${id}@example.test`;
  await db()
    .insert(user)
    .values({
      id,
      name: 'Google only',
      email: googleEmail,
      emailVerified: true,
    });
  await db()
    .insert(account)
    .values({
      id: randomUUID(),
      userId: id,
      providerId: 'google',
      accountId: id,
    });
  await auth.handler(
    req('request-password-reset', {
      email: googleEmail,
      redirectTo: `${baseURL}/reset-password`,
    })
  );
  assert.match(mails.at(-1)!, /Google/);
  assert.doesNotMatch(mails.at(-1)!, /reset-password\//);
  const [googleToken] = await db()
    .select()
    .from(verification)
    .where(eq(verification.value, id));
  assert.equal(
    (
      await auth.handler(
        req('reset-password', {
          token: googleToken.identifier.replace('reset-password:', ''),
          newPassword: 'Attack-password-12345',
        })
      )
    ).status,
    400
  );
  assert.equal(
    (await db().select().from(account).where(eq(account.userId, id))).filter(
      (a: any) => a.providerId === 'credential'
    ).length,
    0
  );
});
