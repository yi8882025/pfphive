import type { WebhookEvent } from '@waffo/pancake-ts';
import type { WaffoOrderSnapshot } from '@/extensions/payment/waffo';

// Only constructed after signature verification and ledger scope/money checks.
// No customer data, raw payload or signature is retained.
export type WaffoPeriodEvidence = {
  version: 1;
  orderId: string;
  periodNumber: number;
  eventType: string;
  eventAt: string;
} & (
  | { kind: 'payment'; paymentId: string }
  | {
      kind: 'period';
      start: string;
      end: string;
      exactStart?: string;
      exactEnd?: string;
    }
);

function validDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}
function dateOnly(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
function matches(signed: string, precise: string) {
  return dateOnly(signed)
    ? signed === new Date(precise).toISOString().slice(0, 10)
    : Date.parse(signed) === Date.parse(precise);
}

export function captureWaffoPeriodEvidence(
  event: WebhookEvent | undefined,
  snapshot: WaffoOrderSnapshot
): WaffoPeriodEvidence | undefined {
  if (!event || !snapshot.subscriptionProduct) return;
  const d = event.data;
  if (!Number.isSafeInteger(d.periodNumber) || d.periodNumber! < 1) return;
  if (!validDate(event.timestamp)) throw new Error('Waffo event time missing');
  const base = {
    version: 1 as const,
    orderId: snapshot.id,
    periodNumber: d.periodNumber!,
    eventType: event.eventType,
    eventAt: event.timestamp,
  };
  if (event.eventType === 'subscription.payment_succeeded') {
    if (!d.paymentId || event.eventId !== d.paymentId)
      throw new Error('Waffo payment event identity mismatch');
    return { ...base, kind: 'payment', paymentId: d.paymentId };
  }
  if (
    ![
      'subscription.activated',
      'subscription.renewed',
      'subscription.recovered',
    ].includes(event.eventType)
  )
    return;
  if (
    d.billingPeriod !== 'monthly' ||
    !validDate(d.currentPeriodStart) ||
    !validDate(d.currentPeriodEnd)
  )
    throw new Error('Waffo signed billing period missing');
  if (Date.parse(d.currentPeriodEnd) < Date.parse(d.currentPeriodStart))
    throw new Error('Waffo signed billing period invalid');
  return resolveWaffoPeriodEvidence(
    {
      ...base,
      kind: 'period',
      start: d.currentPeriodStart,
      end: d.currentPeriodEnd,
    },
    snapshot
  );
}

export function resolveWaffoPeriodEvidence(
  evidence: WaffoPeriodEvidence,
  snapshot: WaffoOrderSnapshot
): WaffoPeriodEvidence {
  if (
    evidence.kind !== 'period' ||
    evidence.exactEnd ||
    evidence.orderId !== snapshot.id
  )
    return evidence;
  let start = evidence.start,
    end = evidence.end;
  if (dateOnly(start) || dateOnly(end)) {
    // Real notifications truncate dates; never manufacture a midnight expiry.
    // A newer snapshot could be another compressed cycle on the same day.
    if (
      !validDate(snapshot.currentPeriodStart) ||
      !validDate(snapshot.currentPeriodEnd) ||
      !validDate(snapshot.updatedAt) ||
      Date.parse(snapshot.updatedAt) > Date.parse(evidence.eventAt) ||
      !matches(start, snapshot.currentPeriodStart) ||
      !matches(end, snapshot.currentPeriodEnd)
    )
      return evidence;
    start = snapshot.currentPeriodStart;
    end = snapshot.currentPeriodEnd;
  }
  if (Date.parse(end) <= Date.parse(start)) return evidence;
  return {
    ...evidence,
    exactStart: new Date(start).toISOString(),
    exactEnd: new Date(end).toISOString(),
  };
}

export function waffoPaymentPeriod(
  evidence: WaffoPeriodEvidence[],
  orderId: string,
  paymentId: string
): { hasPaymentEvidence: boolean; end?: Date } {
  const payments = evidence.filter(
    (e) =>
      e.orderId === orderId && e.kind === 'payment' && e.paymentId === paymentId
  );
  const numbers = new Set(payments.map((e) => e.periodNumber));
  if (numbers.size !== 1) return { hasPaymentEvidence: payments.length > 0 };
  const periods = evidence.filter(
    (e) =>
      e.orderId === orderId &&
      e.kind === 'period' &&
      e.periodNumber === payments[0].periodNumber
  );
  const exact = new Set(
    periods.flatMap((e) =>
      e.kind === 'period' && e.exactStart && e.exactEnd
        ? [JSON.stringify([e.exactStart, e.exactEnd])]
        : []
    )
  );
  if (exact.size !== 1) return { hasPaymentEvidence: true };
  const [start, end] = JSON.parse([...exact][0]) as string[];
  // Conflicting signed evidence is never resolved by choosing the newest one.
  if (
    periods.some(
      (e) =>
        e.kind === 'period' &&
        (!matches(e.start, start) || !matches(e.end, end))
    )
  )
    return { hasPaymentEvidence: true };
  return { hasPaymentEvidence: true, end: new Date(end) };
}
