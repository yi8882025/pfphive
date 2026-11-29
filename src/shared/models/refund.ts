import { recordOrderEvents } from '@/shared/services/user-events';
import { and, eq, inArray } from 'drizzle-orm';
import { credit, order } from '@/config/db/schema';
import { db } from '@/core/db';
import { getUuid } from '@/shared/lib/hash';
import {
  PaymentRefund,
  PaymentProvider,
  RefundRejectedError,
} from '@/extensions/payment/types';
import { assertAtomicPaymentDatabase } from './payment-database';

export const automaticRefundProviders = ['stripe', 'paypal'];
export class RefundStateError extends Error {}

// Called inside the SAME ledger transaction by both commands and verified events.
// Updating the order first serializes all competing paths (SQLite write lock / PG row lock).
export async function settleRefundInTransaction(
  tx: any,
  orderNo: string,
  refund: PaymentRefund
) {
  if (refund.status !== 'succeeded')
    throw new RefundStateError('Refund is not confirmed');
  const [row] = await tx
    .update(order)
    .set({ status: 'refunding' })
    .where(
      and(
        eq(order.orderNo, orderNo),
        inArray(order.status, ['paid', 'refunding', 'manual_review'])
      )
    )
    .returning();
  if (!row) {
    const [existing] = await tx
      .select()
      .from(order)
      .where(eq(order.orderNo, orderNo));
    if (existing?.status === 'refunded') return existing;
    throw new RefundStateError('Order is not refundable');
  }
  const amount = row.paymentAmount ?? row.amount;
  const currency = row.paymentCurrency || row.currency;
  if (
    refund.amount !== amount ||
    refund.currency.toLowerCase() !== currency.toLowerCase()
  )
    throw new RefundStateError(
      'Only a confirmed full refund can reclaim credits'
    );
  if (!refund.refundId || amount <= 0)
    throw new RefundStateError('Invalid refund receipt');
  // Historical grants may use arbitrary transaction numbers; select by the order.
  const query = tx
    .select()
    .from(credit)
    .where(
      and(
        eq(credit.orderNo, orderNo),
        eq(credit.userId, row.userId),
        eq(credit.transactionType, 'grant')
      )
    );
  const grants = await (typeof query.for === 'function'
    ? query.for('update')
    : query);
  let reclaimed = 0;
  for (const grant of grants) {
    if (grant.status === 'revoked') continue;
    const available =
      grant.status === 'active' &&
      (!grant.expiresAt || grant.expiresAt > new Date())
        ? Math.max(0, grant.remainingCredits)
        : 0;
    reclaimed += available;
    await tx
      .update(credit)
      .set({ remainingCredits: 0, status: 'revoked' })
      .where(eq(credit.id, grant.id));
  }
  // Even a zero debit is an audit receipt; its deterministic number is a final uniqueness guard.
  await tx.insert(credit).values({
    id: getUuid(),
    userId: row.userId,
    orderNo,
    transactionNo: `refund-clawback-${orderNo}`,
    transactionType: 'consume',
    transactionScene: 'refund_clawback',
    credits: -reclaimed,
    remainingCredits: 0,
    status: 'active',
    description: 'Unused credits reclaimed after payment refund',
  });
  const [result] = await tx
    .update(order)
    .set({
      status: 'refunded',
      refundedAt: refund.refundedAt || new Date(),
      refundId: refund.refundId,
      refundAmount: refund.amount,
      refundCredits: reclaimed,
      refundError: null,
    })
    .where(eq(order.id, row.id))
    .returning();
  return result;
}

export async function settleRefund(
  orderNo: string,
  refund: PaymentRefund,
  database = db()
) {
  assertAtomicPaymentDatabase();
  const result = await database.transaction((tx: any) =>
    settleRefundInTransaction(tx, orderNo, refund)
  );
  await recordOrderEvents(orderNo, database);
  return result;
}

export async function refundOrder(
  orderNo: string,
  provider: PaymentProvider | undefined,
  manual = false,
  database = db()
) {
  assertAtomicPaymentDatabase();
  const [initial] = await database
    .select()
    .from(order)
    .where(eq(order.orderNo, orderNo));
  if (!initial || initial.status !== 'paid')
    throw new RefundStateError('Order is not paid or refund already started');
  if (manual) {
    if (automaticRefundProviders.includes(initial.paymentProvider))
      throw new RefundStateError('Use the provider refund API');
    return settleRefund(
      orderNo,
      {
        refundId: `manual-${orderNo}`,
        status: 'succeeded',
        amount: initial.paymentAmount ?? initial.amount,
        currency: initial.paymentCurrency || initial.currency,
      },
      database
    );
  }
  if (!provider?.refundPayment || provider.name !== initial.paymentProvider)
    throw new RefundStateError('Refund provider unavailable');
  const [claimed] = await database
    .update(order)
    .set({ status: 'refunding', refundError: null })
    .where(and(eq(order.orderNo, orderNo), eq(order.status, 'paid')))
    .returning();
  if (!claimed) throw new RefundStateError('Refund already started');
  let receipt: PaymentRefund;
  try {
    receipt = await provider.refundPayment({
      orderNo,
      transactionId: claimed.transactionId,
      sessionId: claimed.paymentSessionId,
      invoiceId: claimed.invoiceId,
      paymentType: claimed.paymentType,
      amount: claimed.paymentAmount ?? claimed.amount,
      currency: claimed.paymentCurrency || claimed.currency,
    });
  } catch (error) {
    // A network timeout may have refunded cash: keep the claim until verified notification/reconciliation.
    await database
      .update(order)
      .set({
        status: error instanceof RefundRejectedError ? 'paid' : 'refunding',
        refundError:
          error instanceof RefundRejectedError
            ? error.message.slice(0, 180)
            : 'provider_response_unknown',
      })
      .where(and(eq(order.orderNo, orderNo), eq(order.status, 'refunding')));
    throw error;
  }
  if (receipt.status === 'failed') {
    await database
      .update(order)
      .set({
        status: 'paid',
        refundError: receipt.failureReason || 'provider_refund_failed',
      })
      .where(and(eq(order.orderNo, orderNo), eq(order.status, 'refunding')));
    throw new RefundRejectedError(
      receipt.failureReason || 'provider_refund_failed'
    );
  }
  if (receipt.status === 'pending') {
    await database
      .update(order)
      .set({ refundId: receipt.refundId })
      .where(and(eq(order.orderNo, orderNo), eq(order.status, 'refunding')));
    return { ...claimed, refundId: receipt.refundId };
  }
  // Do not reset to paid if this local transaction fails after cash was refunded.
  return settleRefund(orderNo, receipt, database);
}
