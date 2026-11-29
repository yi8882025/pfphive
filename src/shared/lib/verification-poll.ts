import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const pollCookie = 'pfp_verification_poll';
export const pollPath = '/api/user/is-email-verified';
export const pollLifetime = 24 * 60 * 60;

function mac(secret: string, ...parts: string[]) {
  return createHmac('sha256', secret)
    .update(JSON.stringify(['verification-poll-v1', ...parts]))
    .digest('base64url');
}

export function issuePollCookie(
  secret: string,
  email: string,
  pendingId?: string
) {
  if (!secret) throw new Error('Missing auth secret');
  const nonce = randomBytes(16).toString('hex');
  const account = mac(
    secret,
    nonce,
    pendingId || randomBytes(32).toString('hex')
  );
  const payload = Buffer.from(
    JSON.stringify([
      email.trim().toLowerCase(),
      Date.now() + pollLifetime * 1000,
      nonce,
      account,
    ])
  ).toString('base64url');
  return payload + '.' + mac(secret, payload);
}

export async function pollVerified(
  secret: string,
  email: string,
  cookie: string | undefined,
  sessionUser: { email: string; emailVerified: boolean } | null | undefined,
  lookup: (
    email: string
  ) => Promise<{ id: string; emailVerified: boolean } | undefined>
) {
  if (!email) return false;
  if (sessionUser?.email.trim().toLowerCase() === email)
    return sessionUser.emailVerified;
  if (!cookie || !secret) return false;
  const [payload, signature, extra] = cookie.split('.');
  if (!payload || !signature || extra !== undefined) return false;
  const supplied = Buffer.from(signature);
  const expected = Buffer.from(mac(secret, payload));
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  )
    return false;
  const [boundEmail, expiry, nonce, account] = JSON.parse(
    Buffer.from(payload, 'base64url').toString()
  );
  if (boundEmail !== email || expiry <= Date.now()) return false;
  const row = await lookup(email);
  return !!row?.emailVerified && account === mac(secret, nonce, row.id);
}
