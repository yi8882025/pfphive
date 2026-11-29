/** Only these fields can be persisted or rendered. Never accept arbitrary metadata. */
const entry = (
  color: 'green' | 'red' | 'amber' | 'gray',
  client: boolean,
  fields: string[]
) => ({ color, client, fields });
export const events = {
  catalog_support_exposure: entry('gray', true, ['variant']),
  purchase_entry_viewed: entry('amber', true, [
    'path',
    'entry',
    'balance',
    'mode',
    'planId',
    'orderNo',
    'source',
  ]),
  purchase_entry_clicked: entry('amber', true, [
    'path',
    'entry',
    'balance',
    'mode',
    'planId',
    'orderNo',
    'source',
  ]),
  restricted_standard_clicked: entry('amber', true, [
    'path',
    'entry',
    'balance',
    'mode',
    'planId',
    'orderNo',
    'source',
  ]),
  insufficient_credits_viewed: entry('amber', true, [
    'path',
    'entry',
    'balance',
    'mode',
    'planId',
    'orderNo',
    'source',
  ]),
  checkout_started: entry('amber', false, [
    'path',
    'entry',
    'balance',
    'mode',
    'planId',
    'orderNo',
    'source',
  ]),
  payment_succeeded: entry('green', false, [
    'path',
    'entry',
    'balance',
    'mode',
    'planId',
    'orderNo',
    'source',
  ]),
  visit: entry('gray', true, ['path', 'source', 'language']),
  signup: entry('gray', false, ['method']),
  email_verified: entry('gray', false, []),
  login: entry('gray', false, ['method']),
  upload: entry('gray', false, ['tool']),
  generate_start: entry('gray', false, [
    'taskId',
    'tool',
    'mode',
    'background',
    'aspectRatio',
    'padding',
    'inputType',
  ]),
  generate_success: entry('gray', false, ['taskId', 'tool', 'mode']),
  generate_failed: entry('red', false, [
    'taskId',
    'tool',
    'mode',
    'reason',
    'returnedCredits',
  ]),
  download: entry('gray', false, ['taskId', 'tool', 'scope']),
  delete: entry('gray', false, ['taskId', 'tool', 'scope']),
  paywall_hit: entry('amber', true, ['tool', 'mode', 'balance']),
  pricing_view: entry('amber', true, ['from']),
  plan_selected: entry('amber', true, ['planId']),
  checkout_start: entry('amber', false, [
    'orderNo',
    'planId',
    'provider',
    'amount',
    'currency',
  ]),
  checkout_cancel: entry('amber', false, ['orderNo', 'provider']),
  payment_success: entry('green', false, [
    'orderNo',
    'amount',
    'currency',
    'provider',
  ]),
  payment_failed: entry('red', false, [
    'orderNo',
    'amount',
    'currency',
    'provider',
  ]),
  credits_granted: entry('green', false, [
    'creditId',
    'credits',
    'scene',
    'orderNo',
    'planId',
    'balance',
    'path',
    'mode',
    'entry',
  ]),
  refund: entry('red', false, ['orderNo', 'reclaimedCredits']),
  rate_limited: entry('red', false, [
    'endpoint',
    'limit',
    'windowMinutes',
    'requested',
    'used',
    'held',
    'remaining',
    'retryAfterSeconds',
  ]),
  risk_flagged: entry('red', false, ['reason']),
} as const;
export type EventKind = keyof typeof events;
export function isEventKind(kind: unknown): kind is EventKind {
  return typeof kind === 'string' && Object.hasOwn(events, kind);
}
export function filterEventDetail(
  kind: EventKind,
  detail: unknown
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  if (!detail || typeof detail !== 'object' || Array.isArray(detail))
    return clean;
  for (const key of events[kind].fields.slice(0, 10)) {
    const value = (detail as Record<string, unknown>)[key];
    if (typeof value === 'string') {
      // URLs, filenames, query strings, and control characters are never displayed.
      if (/https?:|X-Amz|\.(jpg|jpeg|png|webp)(\b|\?)/i.test(value)) continue;
      clean[key] = value
        .replace(/[\x00-\x1f\x7f]/g, '')
        .split(/[?#]/)[0]
        .slice(0, 200);
    } else if (
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))
    )
      clean[key] = value;
  }
  return clean;
}
