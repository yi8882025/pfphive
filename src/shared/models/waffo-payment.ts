import { recordOrderEvents } from '@/shared/services/user-events';
import { assertAtomicPaymentDatabase } from './payment-database';
import { settleRefundInTransaction } from './refund';
import { and, eq, inArray, or, gt } from 'drizzle-orm';

import {
  captureWaffoPeriodEvidence,
  resolveWaffoPeriodEvidence,
  waffoPaymentPeriod,
  type WaffoPeriodEvidence,
} from './waffo-period-evidence';

import { envConfigs } from '@/config';
import {
  credit,
  order,
  paymentEvent,
  paymentCheckoutSlot,
  paymentSubscriptionSlot,
  subscription,
} from '@/config/db/schema';
import { db } from '@/core/db';
import {
  moneyMinor,
  paymentKey,
  type WaffoOrderSnapshot,
  type WaffoSession,
} from '@/extensions/payment/waffo';
import { getUuid } from '@/shared/lib/hash';
import type { NewOrder } from './order';
import type { Subscription } from './subscription';
import type { PaymentProvider } from '@/extensions/payment/types';

export { assertAtomicPaymentDatabase } from './payment-database';
export async function reserveWaffoOrder(newOrder: NewOrder, database = db()) {
  assertAtomicPaymentDatabase();
  return database.transaction(async (tx: any) => {
    await tx.insert(paymentCheckoutSlot).values({
      id: paymentKey(
        'checkout-slot',
        newOrder.userId,
        newOrder.paymentEnvironment!,
        newOrder.paymentProductId!
      ),
      orderNo: newOrder.orderNo,
    });
    if (newOrder.paymentType === 'subscription') {
      const [existing] = await tx
        .select()
        .from(subscription)
        .where(
          and(
            eq(subscription.userId, newOrder.userId),
            or(
              inArray(subscription.status, [
                'active',
                'pending_cancel',
                'past_due',
                'trialing',
                'pending',
              ]),
              and(
                eq(subscription.status, 'canceled'),
                gt(subscription.currentPeriodEnd, new Date())
              )
            )
          )
        );
      if (existing)
        throw new Error(
          'An existing subscription must end before starting another'
        );
      // A unique user key serializes concurrent checkout requests, including pending sessions.
      await tx
        .insert(paymentSubscriptionSlot)
        .values({ userId: newOrder.userId, orderNo: newOrder.orderNo });
    }
    const [saved] = await tx.insert(order).values(newOrder).returning();
    return saved;
  });
}

function date(value: string | undefined): Date {
  const result = new Date(value || '');
  if (!Number.isFinite(result.getTime()))
    throw new Error('Waffo period or payment date missing');
  return result;
}
function validateScope(
  local: any,
  snapshot: WaffoOrderSnapshot,
  environment: string,
  storeId: string
) {
  if (
    local.paymentProvider !== 'waffo' ||
    local.paymentEnvironment !== environment ||
    local.paymentStoreId !== storeId ||
    snapshot.testMode !== (environment === 'test') ||
    snapshot.store.id !== storeId ||
    local.orderNo !== snapshot.orderMerchantExternalId ||
    local.userId !== snapshot.merchantProvidedBuyerIdentity ||
    local.paymentProductId !==
      (snapshot.onetimeProduct?.id || snapshot.subscriptionProduct?.id)
  )
    throw new Error('Waffo ownership or product mismatch');
  if (
    (local.paymentType === 'subscription') !==
    Boolean(snapshot.subscriptionProduct)
  )
    throw new Error('Waffo product type mismatch');
}
function validateMoney(
  local: any,
  payment: WaffoOrderSnapshot['payments'][number]
) {
  const currency = local.currency.toUpperCase();
  const price = payment.snapshotAmountDetails;
  if (
    !price ||
    price.currency?.toUpperCase() !== currency ||
    payment.pspAmountDetails?.currency.toUpperCase() !== currency
  )
    throw new Error('Waffo currency mismatch');
  const subtotal = moneyMinor(price.subtotal, currency);
  const total = moneyMinor(price.total, currency);
  const tax = moneyMinor(price.taxAmount, currency);
  const charged = moneyMinor(payment.pspAmountDetails!.amount, currency);
  if (
    subtotal !== local.amount ||
    subtotal + tax !== total ||
    charged !== total ||
    charged <= 0
  )
    throw new Error('Waffo amount mismatch');
  return charged;
}

/** One DB transaction includes event receipt, order claim, grants, refunds and subscription state. */
export async function settleWaffoSession(
  session: WaffoSession,
  database = db()
) {
  assertAtomicPaymentDatabase();
  if (!session.waffo) return; // Checkout not yet materialized at provider: still pending.
  const { snapshot, environment, storeId, event } = session.waffo;
  const result = await database.transaction(async (tx: any) => {
    // Write first: obtains the database processing lock before any grant can be inserted.
    const [local] = await tx
      .update(order)
      .set({ updatedAt: new Date() })
      .where(eq(order.orderNo, snapshot.orderMerchantExternalId))
      .returning();
    if (!local) throw new Error('Waffo local order missing');
    validateScope(local, snapshot, environment, storeId);
    const eventKey = event
      ? paymentKey(
          'waffo-event-v2',
          environment,
          storeId,
          event.eventType,
          event.eventId
        )
      : undefined;
    let eventAlreadyStored = false;
    if (eventKey) {
      const [done] = await tx
        .select()
        .from(paymentEvent)
        .where(eq(paymentEvent.id, eventKey));
      eventAlreadyStored = Boolean(done);
      if (
        event!.mode !== environment ||
        event!.storeId !== storeId ||
        event!.data.orderId !== snapshot.id ||
        (event!.data.orderMerchantExternalId &&
          event!.data.orderMerchantExternalId !== local.orderNo) ||
        event!.data.merchantProvidedBuyerIdentity !== local.userId
      )
        throw new Error('Waffo notification mismatch');
      const d = event!.data;
      if (
        ['order.completed', 'subscription.payment_succeeded'].includes(
          event!.eventType
        )
      ) {
        const paid = snapshot.payments.find(
          (p) => p.id === d.paymentId && p.status === 'succeeded'
        );
        if (
          !paid ||
          event!.eventId !== d.paymentId ||
          d.paymentStatus !== 'succeeded' ||
          d.currency.toUpperCase() !== local.currency.toUpperCase()
        )
          throw new Error('Waffo payment notification mismatch');
        if (
          moneyMinor(d.chargedAmount, local.currency) !==
            validateMoney(local, paid) ||
          !d.listPrice ||
          moneyMinor(d.listPrice.subtotal, local.currency) !== local.amount ||
          moneyMinor(d.listPrice.taxAmount, local.currency) !==
            moneyMinor(paid.snapshotAmountDetails.taxAmount, local.currency) ||
          moneyMinor(d.listPrice.total, local.currency) !==
            validateMoney(local, paid)
        )
          throw new Error('Waffo notification money mismatch');
      }
      if (event!.eventType === 'refund.succeeded') {
        const paid = snapshot.payments.find((p) =>
          p.refunds.some(
            (r) => r.id === event!.eventId && r.status === 'succeeded'
          )
        );
        const refund = paid?.refunds.find((r) => r.id === event!.eventId);
        if (
          !paid ||
          !refund ||
          d.refundStatus !== 'succeeded' ||
          d.currency.toUpperCase() !== local.currency.toUpperCase() ||
          !d.originalPayment ||
          moneyMinor(d.originalPayment.subtotal, local.currency) !==
            local.amount ||
          moneyMinor(d.originalPayment.taxAmount, local.currency) !==
            moneyMinor(paid.snapshotAmountDetails.taxAmount, local.currency) ||
          moneyMinor(d.originalPayment.total, local.currency) !==
            validateMoney(local, paid) ||
          moneyMinor(d.originalChargedAmount, local.currency) !==
            validateMoney(local, paid) ||
          moneyMinor(d.refundedAmount, local.currency) !==
            moneyMinor(refund.pspAmountDetails?.amount, local.currency)
        )
          throw new Error('Waffo refund notification mismatch');
      }
    }
    const recurring = local.paymentType === 'subscription';
    let start: Date | undefined, end: Date | undefined;
    const successes = snapshot.payments
      .filter((p) => p.status === 'succeeded')
      .sort(
        (a, b) => date(a.createdAt).getTime() - date(b.createdAt).getTime()
      );
    if (recurring && successes.length) {
      if (snapshot.billingPeriod !== 'monthly')
        throw new Error('Unsupported Waffo billing period');
      start = date(snapshot.currentPeriodStart);
      end = date(snapshot.currentPeriodEnd);
      if (end <= start) throw new Error('Invalid Waffo billing period');
    }
    // Read only this scoped original order's verified evidence. Keep evidence and
    // grants in the same order-lock transaction; callbacks can finish a delayed join.
    const evidence: WaffoPeriodEvidence[] = [];
    if (recurring) {
      const rows = await tx
        .select()
        .from(paymentEvent)
        .where(
          and(
            eq(paymentEvent.provider, 'waffo'),
            eq(paymentEvent.environment, environment),
            eq(paymentEvent.orderNo, local.orderNo)
          )
        );
      for (const row of rows) {
        let stored;
        try {
          stored = JSON.parse(row.outcome);
        } catch {
          continue;
        }
        if (
          stored.version !== 1 ||
          stored.orderId !== snapshot.id ||
          !['payment', 'period'].includes(stored.kind)
        )
          continue;
        const resolved = resolveWaffoPeriodEvidence(stored, snapshot);
        evidence.push(resolved);
        if (JSON.stringify(resolved) !== row.outcome)
          await tx
            .update(paymentEvent)
            .set({ outcome: JSON.stringify(resolved) })
            .where(eq(paymentEvent.id, row.id));
      }
    }
    const incomingEvidence = eventAlreadyStored
      ? undefined
      : captureWaffoPeriodEvidence(event, snapshot);
    if (incomingEvidence) {
      if (event!.data.currency.toUpperCase() !== local.currency.toUpperCase())
        throw new Error('Waffo period evidence currency mismatch');
      evidence.push(incomingEvidence);
    }
    const subscriptionNo = `waffo-${paymentKey(environment, storeId, snapshot.id)}`;
    const [knownSubscription] = recurring
      ? await tx
          .select()
          .from(subscription)
          .where(eq(subscription.subscriptionNo, subscriptionNo))
      : [];
    for (const payment of successes) {
      const charged = validateMoney(local, payment);
      const key = paymentKey('waffo-payment', environment, storeId, payment.id);
      let [receipt] = await tx
        .select()
        .from(order)
        .where(eq(order.paymentBusinessKey, key));
      if (
        receipt &&
        (receipt.userId !== local.userId ||
          receipt.paymentProductId !== local.paymentProductId)
      )
        throw new Error('Waffo payment already belongs to another order');
      const paidAt = date(payment.createdAt);
      const correlated = waffoPaymentPeriod(evidence, snapshot.id, payment.id);
      // A callback may see a new charge before either signed event or rollover.
      // Never give that renewal the previous period's expiry just because it was
      // collected early and its createdAt falls inside the old period.
      const needsRolloverProof = Boolean(
        local.paymentBusinessKey &&
          local.paymentBusinessKey !== key &&
          knownSubscription?.currentPeriodEnd &&
          end! <= knownSubscription.currentPeriodEnd
      );
      const awaitingProof = correlated.hasPaymentEvidence || needsRolloverProof;
      const periodEnd =
        correlated.end ||
        (!awaitingProof && recurring && paidAt >= start! && paidAt < end!
          ? end
          : undefined);
      const periodKnown = !recurring || Boolean(periodEnd);
      if (!receipt) {
        // The current order period cannot establish a historical payment's expiry.
        // Leave a concrete manual review record rather than assign current-period credits.
        const values = {
          status: periodKnown
            ? 'paid'
            : awaitingProof || paidAt >= end!
              ? 'pending'
              : 'manual_review',
          paymentBusinessKey: key,
          transactionId: payment.id,
          paymentAmount: charged,
          paymentCurrency: local.currency,
          paymentUserId: local.userId,
          paidAt,
          subscriptionId: recurring ? snapshot.id : null,
          subscriptionNo: recurring ? subscriptionNo : null,
          paymentResult: JSON.stringify({
            paymentId: payment.id,
            reason: periodKnown
              ? 'verified'
              : awaitingProof
                ? 'awaiting_verified_subscription_period'
                : paidAt >= end!
                  ? 'awaiting_subscription_period'
                  : 'historical_period_requires_review',
          }),
        };
        // The first payment occupies the original order; each later payment gets its own order.
        const [root] = await tx
          .select()
          .from(order)
          .where(eq(order.id, local.id));
        if (!root.paymentBusinessKey) {
          [receipt] = await tx
            .update(order)
            .set(values)
            .where(eq(order.id, local.id))
            .returning();
        } else {
          if (!recurring)
            throw new Error('Multiple payments on a one-time order');
          [receipt] = await tx
            .insert(order)
            .values({
              ...local,
              ...values,
              id: getUuid(),
              orderNo: `wr-${key}`,
              paymentType: 'renew',
              createdAt: new Date(),
              checkoutInfo: '{}',
              checkoutResult: null,
              checkoutUrl: null,
              paymentSessionId: null,
            })
            .returning();
        }
        if (periodKnown && local.creditsAmount > 0) {
          const expiresAt = recurring
            ? periodEnd
            : new Date(paidAt.getTime() + local.creditsValidDays * 86400000);
          if (!expiresAt || !Number.isFinite(expiresAt.getTime()))
            throw new Error('Credit expiry missing');
          await tx.insert(credit).values({
            id: getUuid(),
            userId: local.userId,
            orderNo: receipt.orderNo,
            subscriptionNo: recurring ? subscriptionNo : null,
            transactionNo: `payment-grant-${receipt.orderNo}`,
            transactionType: 'grant',
            transactionScene: recurring ? 'subscription' : 'payment',
            credits: local.creditsAmount,
            remainingCredits: local.creditsAmount,
            expiresAt,
            status: 'active',
            description: 'Payment credits',
          });
        }
      }
      // Only period-related holds may recover, never refunds or unrelated review.
      let receiptResult: { reason?: string; paymentId?: string } = {};
      try {
        receiptResult = JSON.parse(receipt.paymentResult || '{}');
      } catch {}
      const periodHold =
        receiptResult.paymentId === payment.id &&
        ((receipt.status === 'pending' &&
          [
            'awaiting_subscription_period',
            'awaiting_verified_subscription_period',
          ].includes(receiptResult.reason || '')) ||
          (receipt.status === 'manual_review' &&
            receiptResult.reason === 'historical_period_requires_review' &&
            Boolean(correlated.end)));
      if (periodHold && recurring && periodEnd) {
        await tx
          .update(order)
          .set({
            status: 'paid',
            paymentResult: JSON.stringify({
              paymentId: payment.id,
              reason: 'verified',
            }),
          })
          .where(eq(order.id, receipt.id));
        if (local.creditsAmount > 0)
          await tx.insert(credit).values({
            id: getUuid(),
            userId: local.userId,
            orderNo: receipt.orderNo,
            subscriptionNo,
            transactionNo: `payment-grant-${receipt.orderNo}`,
            transactionType: 'grant',
            transactionScene: 'subscription',
            credits: local.creditsAmount,
            remainingCredits: local.creditsAmount,
            expiresAt: periodEnd,
            status: 'active',
            description: 'Payment credits',
          });
      }
      let refunded = 0;
      for (const refund of payment.refunds.filter(
        (r) => r.status === 'succeeded'
      )) {
        if (
          refund.pspAmountDetails?.currency.toUpperCase() !==
          local.currency.toUpperCase()
        )
          throw new Error('Refund currency mismatch');
        const amount = moneyMinor(
          refund.pspAmountDetails!.amount,
          local.currency
        );
        if (amount <= 0) throw new Error('Invalid refund amount');
        refunded += amount;
        const refundKey = paymentKey(
          'waffo-refund',
          environment,
          storeId,
          refund.id
        );
        const [known] = await tx
          .select()
          .from(paymentEvent)
          .where(eq(paymentEvent.id, refundKey));
        if (!known)
          await tx.insert(paymentEvent).values({
            id: refundKey,
            provider: 'waffo',
            environment,
            eventId: refund.id,
            orderNo: receipt.orderNo,
            outcome: JSON.stringify({
              type: 'refund',
              amount,
              paymentId: payment.id,
            }),
          });
      }
      // Older queries must not erase refunds already confirmed by the provider.
      const knownRefunds = await tx
        .select()
        .from(paymentEvent)
        .where(eq(paymentEvent.orderNo, receipt.orderNo));
      refunded = knownRefunds.reduce((sum: number, row: any) => {
        if (!row.outcome.startsWith('{')) return sum;
        const value = JSON.parse(row.outcome);
        return value.type === 'refund' && value.paymentId === payment.id
          ? sum + value.amount
          : sum;
      }, 0);
      if (refunded > charged)
        throw new Error('Refund exceeds original payment');
      if (refunded === charged && refunded > 0) {
        await settleRefundInTransaction(tx, receipt.orderNo, {
          refundId: `waffo-full-${payment.id}`,
          status: 'succeeded',
          amount: refunded,
          currency: local.currency,
        });
      } else if (refunded > 0 && receipt.status !== 'refunded') {
        await tx
          .update(order)
          .set({
            status: 'manual_review',
            refundAmount: refunded,
            refundError: 'partial_refund_requires_review',
          })
          .where(eq(order.id, receipt.id));
      }
    }
    if (recurring && successes.length) {
      const statuses: Record<string, string> = {
        active: 'active',
        canceling: 'pending_cancel',
        past_due: 'past_due',
        canceled: 'canceled',
        expired: 'expired',
      };
      const status = statuses[snapshot.status];
      if (!status) throw new Error('Unrecognized Waffo subscription state');
      const [existing] = await tx
        .select()
        .from(subscription)
        .where(eq(subscription.subscriptionNo, subscriptionNo));
      const observedAt = date(snapshot.updatedAt);
      const previousAt = existing?.subscriptionResult
        ? new Date(JSON.parse(existing.subscriptionResult).observedAt || 0)
        : new Date(0);
      const terminal = (value: string) =>
        ['canceled', 'expired'].includes(value);
      const rank = (value: string) =>
        terminal(value) ? 2 : value === 'pending_cancel' ? 1 : 0;
      // Cancellation is irreversible in this product. No action/webhook may revive
      // a terminal row, or erase a confirmed cancellation with an active snapshot.
      const nextStatus =
        existing?.status === 'pending_cancel' && !terminal(status)
          ? 'pending_cancel'
          : status;
      const keepPeriod =
        existing?.currentPeriodEnd && existing.currentPeriodEnd > end!;
      const periodStart = keepPeriod ? existing.currentPeriodStart : start;
      const periodEnd = keepPeriod ? existing.currentPeriodEnd : end;
      const values = {
        subscriptionResult: JSON.stringify({
          observedAt: observedAt.toISOString(),
        }),
        status: nextStatus,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        canceledAt: snapshot.canceledAt
          ? date(snapshot.canceledAt)
          : existing?.canceledAt || null,
        canceledEndAt: ['pending_cancel', 'canceled'].includes(nextStatus)
          ? periodEnd
          : null,
      };
      let effective = existing;
      if (!existing) {
        [effective] = await tx
          .insert(subscription)
          .values({
            ...values,
            id: getUuid(),
            subscriptionNo,
            userId: local.userId,
            userEmail: local.userEmail,
            paymentProvider: 'waffo',
            subscriptionId: snapshot.id,
            productId: local.productId,
            paymentProductId: local.paymentProductId,
            amount: local.amount,
            currency: local.currency,
            interval: 'month',
            intervalCount: 1,
            creditsAmount: local.creditsAmount,
            creditsValidDays: local.creditsValidDays,
            planName: local.planName,
            productName: local.productName,
            paymentUserId: local.userId,
          })
          .returning();
      } else {
        const acceptState =
          !terminal(existing.status) &&
          (observedAt > previousAt ||
            (+observedAt === +previousAt &&
              rank(nextStatus) > rank(existing.status)));
        // A delayed successful renewal still proves its paid period even if a
        // terminal event arrived first. Extend dates without reviving state or
        // replacing the newer provider watermark with the old renewal version.
        const paidPeriodExtension =
          (!existing.currentPeriodEnd || end! > existing.currentPeriodEnd) &&
          successes.some((payment) => {
            const paidAt = date(payment.createdAt);
            return paidAt >= start! && paidAt < end!;
          });
        if (acceptState || paidPeriodExtension) {
          const acceptedStatus = acceptState ? nextStatus : existing.status;
          [effective] = await tx
            .update(subscription)
            .set({
              ...values,
              status: acceptedStatus,
              subscriptionResult: acceptState
                ? values.subscriptionResult
                : existing.subscriptionResult,
              canceledAt: acceptState ? values.canceledAt : existing.canceledAt,
              canceledEndAt: ['pending_cancel', 'canceled'].includes(
                acceptedStatus
              )
                ? periodEnd
                : null,
            })
            .where(eq(subscription.id, existing.id))
            .returning();
        }
      }
      // Only the accepted state may release the slot, never a discarded old snapshot.
      if (
        terminal(effective.status) &&
        effective.currentPeriodEnd <= new Date()
      )
        await tx
          .delete(paymentSubscriptionSlot)
          .where(eq(paymentSubscriptionSlot.orderNo, local.orderNo));
    }
    if (
      !successes.length &&
      ['canceled', 'closed', 'failed', 'expired'].includes(snapshot.status)
    ) {
      await tx
        .update(order)
        .set({ status: 'failed' })
        .where(
          and(
            eq(order.id, local.id),
            inArray(order.status, ['pending', 'created'])
          )
        );
      await tx
        .delete(paymentSubscriptionSlot)
        .where(eq(paymentSubscriptionSlot.orderNo, local.orderNo));
    }
    if (
      successes.length ||
      ['canceled', 'closed', 'failed', 'expired'].includes(snapshot.status)
    )
      await tx
        .delete(paymentCheckoutSlot)
        .where(eq(paymentCheckoutSlot.orderNo, local.orderNo));
    if (eventKey && !eventAlreadyStored)
      await tx.insert(paymentEvent).values({
        id: eventKey,
        provider: 'waffo',
        environment,
        eventId: event!.eventId,
        orderNo: local.orderNo,
        outcome: incomingEvidence
          ? JSON.stringify(incomingEvidence)
          : `processed:${event!.eventType}`,
      });
  });
  await recordOrderEvents(snapshot.orderMerchantExternalId, database);
  return result;
}

// Only used when validation failed BEFORE create-session was called.
export async function rejectWaffoCheckout(
  orderNo: string,
  userId: string,
  database = db()
) {
  assertAtomicPaymentDatabase();
  return database.transaction(async (tx: any) => {
    const [claimed] = await tx
      .update(order)
      .set({ status: 'failed' })
      .where(
        and(
          eq(order.orderNo, orderNo),
          eq(order.userId, userId),
          eq(order.paymentProvider, 'waffo'),
          eq(order.status, 'pending')
        )
      )
      .returning();
    if (!claimed) return;
    await tx
      .delete(paymentCheckoutSlot)
      .where(eq(paymentCheckoutSlot.orderNo, orderNo));
    await tx
      .delete(paymentSubscriptionSlot)
      .where(eq(paymentSubscriptionSlot.orderNo, orderNo));
  });
}

export class WaffoCancellationPendingError extends Error {}

/**
 * Billing action entry point. Pass the authenticated user's ID and the server's
 * Waffo provider. Remote I/O stays outside the ledger transaction. The command's
 * timestamp-free result is never written; only a scoped, versioned provider
 * snapshot goes through the same order lock as webhook/renewal reconciliation.
 */
export async function cancelWaffoSubscription(
  {
    subscriptionNo,
    userId,
    provider,
  }: {
    subscriptionNo: string;
    userId: string;
    provider: PaymentProvider;
  },
  database = db()
): Promise<Subscription> {
  assertAtomicPaymentDatabase();
  if (provider.name !== 'waffo' || !provider.cancelSubscription)
    throw new Error('Waffo cancellation provider unavailable');
  const owned = async (): Promise<Subscription> => {
    const [row] = await database
      .select()
      .from(subscription)
      .where(
        and(
          eq(subscription.subscriptionNo, subscriptionNo),
          eq(subscription.userId, userId),
          eq(subscription.paymentProvider, 'waffo')
        )
      );
    if (!row) throw new Error('Waffo subscription not found');
    return row;
  };
  const initial = await owned();
  if (['canceled', 'expired'].includes(initial.status)) return initial;
  if (!['active', 'past_due', 'pending_cancel'].includes(initial.status))
    throw new Error('Waffo subscription cannot be canceled in this state');
  const [root] = await database
    .select()
    .from(order)
    .where(
      and(
        eq(order.subscriptionNo, subscriptionNo),
        eq(order.userId, userId),
        eq(order.paymentProvider, 'waffo'),
        eq(order.paymentType, 'subscription')
      )
    );
  if (!root) throw new Error('Waffo subscription order missing');
  if (
    root.subscriptionId !== initial.subscriptionId ||
    provider.configs.environment !== root.paymentEnvironment ||
    provider.configs.storeId !== root.paymentStoreId
  )
    throw new Error('Waffo cancellation provider scope mismatch');
  if (initial.status !== 'pending_cancel') {
    const confirmation = await provider.cancelSubscription({
      subscriptionId: initial.subscriptionId,
    });
    if (
      confirmation.provider !== 'waffo' ||
      confirmation.subscriptionId !== initial.subscriptionId ||
      !['pending_cancel', 'canceled'].includes(
        confirmation.metadata?.cancellationStatus
      )
    )
      throw new Error('Waffo cancellation not confirmed');
  }
  const session = (await provider.getPaymentSession({
    sessionId: root.orderNo,
  })) as WaffoSession;
  if (
    !session.waffo ||
    session.waffo.snapshot.id !== initial.subscriptionId ||
    session.waffo.snapshot.orderMerchantExternalId !== root.orderNo
  )
    throw new Error('Waffo cancellation reconciliation unavailable');
  await settleWaffoSession(session, database);
  const current = await owned();
  if (!['pending_cancel', 'canceled', 'expired'].includes(current.status))
    throw new WaffoCancellationPendingError(
      'Waffo cancellation is awaiting reconciliation; retry status'
    );
  return current;
}
