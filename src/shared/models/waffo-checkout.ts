import { and, eq, inArray } from 'drizzle-orm';
import { order, paymentCheckoutSlot } from '@/config/db/schema';
import { db } from '@/core/db';
import type { PaymentProvider } from '@/extensions/payment/types';
import type { WaffoSession } from '@/extensions/payment/waffo';
import type { Order } from './order';
import {
  assertAtomicPaymentDatabase,
  settleWaffoSession,
} from './waffo-payment';

const resumableStatuses = ['pending', 'created'];
const reviewMessage =
  'This checkout cannot be resumed safely. Your existing order is awaiting reconciliation; contact support with its order number.';

// A local age limit or an expired login token is NOT a checkout expiry.
// Only the actual create-session receipt can prove that the old link is dead.
const expiryGraceMs = 5 * 60 * 1000;
function canReleaseExpiredCheckout(local: Order, now: number) {
  if (local.paymentType !== 'one-time' || !local.paymentSessionId) return false;
  if (!['pending', 'created', 'manual_review'].includes(local.status))
    return false;
  if (local.status === 'manual_review') {
    try {
      if (
        ![
          'checkout_resume_not_supported',
          'checkout_resume_window_expired',
        ].includes(JSON.parse(local.paymentResult || '{}').reason)
      )
        return false;
    } catch {
      return false;
    }
  }
  if (local.paidAt || local.paymentBusinessKey || local.transactionId)
    return false;
  try {
    const receipt = JSON.parse(local.checkoutResult || '{}');
    const expiry = Date.parse(receipt.expiresAt);
    const created = local.createdAt.getTime();
    return (
      receipt.sessionId === local.paymentSessionId &&
      Number.isFinite(expiry) &&
      expiry > created &&
      expiry <= created + 7 * 24 * 60 * 60 * 1000 &&
      expiry + expiryGraceMs <= now
    );
  } catch {
    return false;
  }
}

async function releaseExpiredEmptyCheckout(
  local: Order,
  session: WaffoSession,
  database: ReturnType<typeof db>,
  now: number
) {
  const absent = session.absentOrder;
  if (
    session.waffo ||
    !absent ||
    absent.orderNo !== local.orderNo ||
    absent.environment !== local.paymentEnvironment ||
    absent.storeId !== local.paymentStoreId ||
    !canReleaseExpiredCheckout(local, now)
  )
    return false;
  return database.transaction(async (tx: any) => {
    // Serialize with settlement, then revalidate: a racing successful payment
    // or a different review reason must win over this stale empty-query result.
    const [current] = await tx
      .update(order)
      .set({ updatedAt: new Date() })
      .where(
        and(eq(order.orderNo, local.orderNo), eq(order.userId, local.userId))
      )
      .returning();
    if (
      !current ||
      current.paymentProvider !== 'waffo' ||
      current.paymentSessionId !== local.paymentSessionId ||
      current.checkoutResult !== local.checkoutResult ||
      !canReleaseExpiredCheckout(current, now)
    )
      return false;
    await tx
      .update(order)
      .set({
        status: 'failed',
        paymentResult: JSON.stringify({
          reason: 'expired_checkout_without_provider_order',
          reconciledAt: new Date(now).toISOString(),
          // Keep the original order/session receipt for any authoritative late event.
        }),
      })
      .where(eq(order.id, current.id));
    await tx
      .delete(paymentCheckoutSlot)
      .where(eq(paymentCheckoutSlot.orderNo, current.orderNo));
    return true;
  });
}

export function waffoCheckoutResumeExpired(local: Order, now = Date.now()) {
  const age = now - local.createdAt.getTime();
  if (!Number.isFinite(age) || age < 0 || age >= 40 * 60 * 1000) return true;
  if (local.checkoutResult) {
    try {
      const expiresAt = JSON.parse(local.checkoutResult).expiresAt;
      if (
        expiresAt &&
        (!Number.isFinite(Date.parse(expiresAt)) ||
          Date.parse(expiresAt) <= now)
      )
        return true;
    } catch {
      return true;
    }
  }
  return false;
}

export async function markExpiredWaffoCheckoutForReview(
  local: Order,
  database = db(),
  now = Date.now()
) {
  if (
    local.paymentProvider !== 'waffo' ||
    !resumableStatuses.includes(local.status) ||
    !waffoCheckoutResumeExpired(local, now)
  )
    return;
  await markForReview(local, 'checkout_resume_window_expired', database);
}

async function markForReview(
  local: Order,
  reason: string,
  database: ReturnType<typeof db>
) {
  assertAtomicPaymentDatabase();
  // Never replace paid/refunded/failed accounting committed by a racing notification.
  await database
    .update(order)
    .set({ status: 'manual_review', paymentResult: JSON.stringify({ reason }) })
    .where(
      and(
        eq(order.orderNo, local.orderNo),
        eq(order.userId, local.userId),
        eq(order.paymentProvider, 'waffo'),
        inArray(order.status, resumableStatuses)
      )
    );
}

/** Reconcile an existing reservation; do not replay an unverified cashier link. */
export async function resumeWaffoCheckout(
  {
    orderNo,
    userId,
    provider,
  }: { orderNo: string; userId: string; provider: PaymentProvider },
  database = db(),
  now?: number
) {
  assertAtomicPaymentDatabase();
  const read = async (): Promise<Order> => {
    const [local] = await database
      .select()
      .from(order)
      .where(
        and(
          eq(order.orderNo, orderNo),
          eq(order.userId, userId),
          eq(order.paymentProvider, 'waffo')
        )
      );
    if (!local) throw new Error('Waffo checkout reservation not found');
    return local;
  };
  let local = await read();
  if (
    provider.name !== 'waffo' ||
    provider.configs.environment !== local.paymentEnvironment ||
    provider.configs.storeId !== local.paymentStoreId
  )
    throw new Error('Waffo checkout provider scope mismatch');
  const result = (current: Order) => ({
    kind:
      current.status === 'manual_review'
        ? ('manual_review' as const)
        : ('result' as const),
    message: current.status === 'manual_review' ? reviewMessage : undefined,
    checkoutInfo: {
      sessionId: current.paymentSessionId || current.orderNo,
      checkoutUrl: current.callbackUrl,
      orderNo: current.orderNo,
    },
  });
  const session = (await provider.getPaymentSession({
    sessionId: local.orderNo,
  })) as WaffoSession;
  if (session.provider !== 'waffo')
    throw new Error('Waffo checkout query provider mismatch');
  await settleWaffoSession(session, database);
  local = await read();
  if (
    await releaseExpiredEmptyCheckout(
      local,
      session,
      database,
      now ?? Date.now()
    )
  )
    return { ...result(await read()), kind: 'retry' as const };
  if (!resumableStatuses.includes(local.status)) return result(local);
  if (waffoCheckoutResumeExpired(local, now)) {
    await markExpiredWaffoCheckoutForReview(local, database, now);
    return result(await read());
  }
  // A cached create-session response does not prove the hosted cashier is usable.
  // Sandbox acceptance showed invalid links before expiresAt after entering the
  // cashier. The public SDK has no verified session-resume/liveness API, including
  // when the order query is still empty. Do not issue a new token, replay a cached
  // URL, rotate the key or create another order to work around that uncertainty.
  await markForReview(local, 'checkout_resume_not_supported', database);
  return result(await read());
}
