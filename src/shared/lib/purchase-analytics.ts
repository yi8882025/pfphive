import { analyticsExcluded } from './analytics-policy';
import { deleteCookie, getCookie } from './cookie';

export const PURCHASE_COOKIE = 'gmt_purchase';
export const PLAUSIBLE_PURCHASE_COOKIE = 'gmt_plausible_purchase';
export type VerifiedPurchase = {
  transaction_id: string;
  value: number;
  currency: string;
  item_id: string;
};
export function parseVerifiedPurchase(value: unknown): VerifiedPurchase | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as VerifiedPurchase;
  if (
    !/^[a-zA-Z0-9_-]{1,100}$/.test(p.transaction_id) ||
    !Number.isFinite(p.value) ||
    p.value < 0 ||
    !/^[A-Z]{3}$/.test(p.currency) ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(p.item_id)
  )
    return null;
  return {
    transaction_id: p.transaction_id,
    value: p.value,
    currency: p.currency,
    item_id: p.item_id,
  };
}
const sent = new Set<string>();
const pendingAttempts = new Map<string, { count: number; nextAt: number }>();
/** Input is provided only by the authenticated, ownership-checked payment status API. */
export function reportVerifiedPurchase(
  value: unknown,
  gaId: string,
  send: (...args: unknown[]) => void
) {
  const p = parseVerifiedPurchase(value);
  if (!p || analyticsExcluded() || sent.has(`${gaId}:${p.transaction_id}`))
    return false;
  const key = `ga_purchase:${gaId}:${p.transaction_id}`;
  try {
    if (localStorage.getItem(key)) return false;
  } catch {}
  send('event', 'purchase', {
    transaction_id: p.transaction_id,
    value: p.value,
    currency: p.currency,
    items: [{ item_id: p.item_id, price: p.value, quantity: 1 }],
    send_to: gaId,
  });
  sent.add(`${gaId}:${p.transaction_id}`);
  try {
    localStorage.setItem(key, '1');
  } catch {}
  return true;
}
/** Query strings/cookies are lookup keys, never payment confirmation. */
export async function reportPendingPurchase(
  gaId: string,
  send: (...args: unknown[]) => void,
  cookieName = PURCHASE_COOKIE
) {
  if (analyticsExcluded()) return;
  const key = getCookie(cookieName);
  if (!key || !/^[a-zA-Z0-9_-]{1,100}$/.test(key)) return;
  const attemptKey = `${gaId}:${key}`;
  const attempt = pendingAttempts.get(attemptKey) || { count: 0, nextAt: 0 };
  if (attempt.count >= 3 || Date.now() < attempt.nextAt) return;
  pendingAttempts.set(attemptKey, {
    count: attempt.count + 1,
    nextAt: Date.now() + 15000,
  });
  try {
    const r = await fetch(
      `/api/payment/status?order_no=${encodeURIComponent(key)}`,
      { cache: 'no-store', signal: AbortSignal.timeout(8000) }
    );
    if (!r.ok) return;
    const data = await r.json();
    if (data.status === 'paid' && data.analyticsPurchase) {
      reportVerifiedPurchase(data.analyticsPurchase, gaId, send);
      deleteCookie(cookieName);
    } else if (['failed', 'refunded', 'manual_review'].includes(data.status))
      deleteCookie(cookieName);
  } catch {
    /* Attribution never blocks the order result. */
  }
}
