import { createHash } from 'node:crypto';
import { getSessionCookie } from 'better-auth/cookies';
import { respData, respErr } from '@/shared/lib/resp';
import { envConfigs } from '@/config';
import { getCookieFromHeader } from '@/shared/lib/cookie';
import { enforceMinIntervalRateLimit } from '@/shared/lib/rate-limit';
import { pollCookie, pollVerified } from '@/shared/lib/verification-poll';
import { getUserInfo, getVerificationAccount } from '@/shared/models/user';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email || '')
      .trim()
      .toLowerCase();
    const cookies = req.headers.get('cookie');
    const proof = getCookieFromHeader(cookies, pollCookie) || getSessionCookie(req);
    // Waiting pages behind one shared IP must not throttle each other: scope by their own cookie.
    const limited = enforceMinIntervalRateLimit(req, {
      intervalMs: 800,
      keyPrefix: 'verification-poll',
      extraKey: proof ? createHash('sha256').update(proof).digest('hex').slice(0, 16) : undefined,
    });
    if (limited) return limited;
    const emailVerified = await pollVerified(
      envConfigs.auth_secret,
      email,
      getCookieFromHeader(cookies, pollCookie),
      getSessionCookie(req) ? await getUserInfo() : null,
      getVerificationAccount
    );
    return respData({ emailVerified });
  } catch (e) {
    console.log('check email verified failed:', e);
    return respErr('check email verified failed');
  }
}
