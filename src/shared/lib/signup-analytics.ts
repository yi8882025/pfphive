import { SIGNUP_COOKIE } from './acquisition';
import { deleteCookie, getCookie } from './cookie';
import { analyticsExcluded } from './analytics-policy';

export function reportPendingSignup(
  gaId: string,
  send: (...args: unknown[]) => void,
  cookieName = SIGNUP_COOKIE
) {
  if (analyticsExcluded()) return;
  const marker = getCookie(cookieName);
  if (!marker) return;
  let decoded: string;
  try {
    decoded = decodeURIComponent(marker);
  } catch {
    deleteCookie(cookieName);
    return;
  }
  const [nonce, method] = decoded.split(':');
  if (!nonce || !['email', 'google', 'github', 'social'].includes(method)) {
    deleteCookie(cookieName);
    return;
  }
  try {
    if (localStorage.getItem(`last_signup_event:${cookieName}`) === nonce) {
      deleteCookie(cookieName);
      return;
    }
  } catch {}
  send('event', 'sign_up', { method, send_to: gaId });
  try {
    localStorage.setItem(`last_signup_event:${cookieName}`, nonce);
  } catch {}
  deleteCookie(cookieName);
}
