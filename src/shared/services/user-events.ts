import { and, eq, gt, gte, isNull, or, sum, sql } from 'drizzle-orm';
import { userEvent, aiTask, credit, order, user } from '@/config/db/schema';
import {
  events,
  EventKind,
  isEventKind,
  filterEventDetail,
} from '@/config/events';
import { db } from '@/core/db';
import { getUuid } from '@/shared/lib/hash';

declare global {
  var __userEventRecordedAt: number | undefined;
}
// Preserve causal order for awaited writes in the same millisecond. Explicit
// historical receipt timestamps retain their original time.
function eventTime() {
  const now = Math.max(Date.now(), (globalThis.__userEventRecordedAt || 0) + 1);
  globalThis.__userEventRecordedAt = now;
  return new Date(now);
}
export async function recordEvent(
  input: {
    kind: EventKind;
    userId?: string;
    visitorId?: string;
    detail?: unknown;
    source?: 'server' | 'client';
    id?: string;
    at?: Date;
  },
  database?: any
) {
  try {
    if (
      !isEventKind(input.kind) ||
      (input.source === 'client' && !events[input.kind].client)
    )
      return false;
    const query = (database ?? db()).insert(userEvent).values({
      id: input.id || getUuid(),
      userId: input.userId || null,
      visitorId: input.visitorId || null,
      kind: input.kind,
      detail: JSON.stringify(filterEventDetail(input.kind, input.detail)),
      source: input.source || 'server',
      createdAt: input.at || eventTime(),
    });
    const result = await (
      typeof query.onConflictDoNothing === 'function'
        ? query.onConflictDoNothing()
        : query.onDuplicateKeyUpdate({ set: { id: sql`id` } })
    ).returning({ id: userEvent.id });
    return result.length > 0;
  } catch {
    console.error('User event could not be recorded'); // Never log private payloads.
    return false;
  }
}
export const visitorPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isCrawler = (ua: string) =>
  /bot|crawler|spider|slurp|headless|preview|facebookexternalhit/i.test(ua);
export async function linkVisitor(
  visitorId: string | undefined,
  userId: string,
  database?: any
) {
  try {
    if (!visitorId || !visitorPattern.test(visitorId)) return;
    await (database ?? db())
      .update(userEvent)
      .set({ userId })
      .where(
        and(
          eq(userEvent.id, `visit:${visitorId}`),
          sql`${userEvent.userId} is null`
        )
      );
  } catch {
    console.error('Visitor event could not be linked');
  }
}

// All event writes happen AFTER ledger transactions commit. An unavailable analytics
// table must never abort a payment/refund transaction (including on Postgres).
async function eventBalance(database: any, userId: string) {
  const [row] = await database
    .select({ total: sum(credit.remainingCredits) })
    .from(credit)
    .where(
      and(
        eq(credit.userId, userId),
        eq(credit.status, 'active'),
        eq(credit.transactionType, 'grant'),
        or(isNull(credit.expiresAt), gt(credit.expiresAt, new Date()))
      )
    );
  return Number(row?.total || 0);
}
export async function recordOrderEvents(orderNo: string, database?: any) {
  try {
    const databaseHandle = database ?? db();
    const [row] = await databaseHandle
      .select()
      .from(order)
      .where(eq(order.orderNo, orderNo));
    if (!row) return;
    const detail = {
      orderNo,
      amount: row.paymentAmount ?? row.amount,
      currency: row.paymentCurrency || row.currency,
      provider: row.paymentProvider,
    };
    let funnel = {};
    try {
      funnel = JSON.parse(row.checkoutInfo || '{}').funnel || {};
    } catch {}
    funnel = {
      ...funnel,
      balance: await eventBalance(databaseHandle, row.userId),
    };
    if (row.paidAt)
      await recordEvent(
        {
          id: `payment-succeeded:${orderNo}`,
          kind: 'payment_succeeded',
          userId: row.userId,
          detail: { ...funnel, orderNo, planId: row.productId },
          at: row.paidAt,
        },
        databaseHandle
      );
    if (row.paidAt)
      await recordEvent(
        {
          id: `paid:${orderNo}`,
          kind: 'payment_success',
          userId: row.userId,
          detail,
          at: row.paidAt,
        },
        databaseHandle
      );
    if (row.status === 'failed')
      await recordEvent(
        {
          id: `payment-failed:${orderNo}`,
          kind: 'payment_failed',
          userId: row.userId,
          detail,
        },
        databaseHandle
      );
    if (row.refundedAt)
      await recordEvent(
        {
          id: `refund:${orderNo}`,
          kind: 'refund',
          userId: row.userId,
          detail: { orderNo, reclaimedCredits: row.refundCredits },
          at: row.refundedAt,
        },
        databaseHandle
      );
    const grants = await databaseHandle
      .select()
      .from(credit)
      .where(
        and(eq(credit.orderNo, orderNo), eq(credit.transactionType, 'grant'))
      );
    for (const grant of grants) await recordCreditEvent(grant, databaseHandle);
  } catch {
    console.error('Order events could not be recorded');
  }
}
export async function recordCreditEvent(row: any, database?: any) {
  if (row?.transactionType !== 'grant') return;
  let funnel = {};
  if (row.orderNo) {
    try {
      const [purchase] = await (database ?? db())
        .select()
        .from(order)
        .where(eq(order.orderNo, row.orderNo));
      if (purchase)
        funnel = {
          ...JSON.parse(purchase.checkoutInfo || '{}').funnel,
          planId: purchase.productId,
          balance: await eventBalance(database ?? db(), row.userId),
        };
    } catch {
      /* Optional context never interrupts the credit ledger. */
    }
  }
  await recordEvent(
    {
      id: `grant:${row.id}`,
      kind: 'credits_granted',
      userId: row.userId,
      detail: {
        ...funnel,
        creditId: row.id,
        credits: row.credits,
        orderNo: row.orderNo || '',
        scene: row.transactionNo?.startsWith('trial-')
          ? 'trial'
          : row.orderNo
            ? 'purchase'
            : 'admin',
      },
    },
    database
  );
}
export async function recordTaskEvent(
  row: any,
  kind: 'generate_start' | 'generate_success' | 'generate_failed',
  database?: any
) {
  if (!row?.scene?.startsWith('apparel-')) return;
  let settings: any = {};
  try {
    const options = JSON.parse(row.options || '{}');
    settings = options.onmodel || options.settings || {};
  } catch {}
  let returnedCredits = 0;
  if (kind === 'generate_failed' && row.creditId) {
    try {
      const [consumption] = await (database ?? db())
        .select({ credits: credit.credits })
        .from(credit)
        .where(
          and(
            eq(credit.id, row.creditId),
            eq(credit.userId, row.userId),
            eq(credit.status, 'deleted'),
            eq(credit.transactionType, 'consume')
          )
        );
      returnedCredits = consumption ? Math.max(0, -consumption.credits) : 0;
    } catch {
      console.error('Refund event amount unavailable');
    }
  }
  await recordEvent(
    {
      id: `${kind}:${row.id}`,
      kind,
      userId: row.userId,
      detail: {
        taskId: row.id,
        tool: row.scene.replace('apparel-', ''),
        mode: row.processingMode,
        ...filterEventDetail('generate_start', settings),
        reason: row.failureReason,
        returnedCredits,
      },
    },
    database
  );
  if (kind === 'generate_failed') {
    try {
      const recent = await (database ?? db())
        .select({ id: aiTask.id })
        .from(aiTask)
        .where(
          and(
            eq(aiTask.userId, row.userId),
            eq(aiTask.status, 'failed'),
            gte(aiTask.updatedAt, new Date(Date.now() - 600000))
          )
        )
        .limit(5);
      if (recent.length >= 5)
        await recordEvent(
          {
            id: `risk:failures:${row.id}`,
            kind: 'risk_flagged',
            userId: row.userId,
            detail: { reason: 'repeated_generation_failures' },
          },
          database
        );
    } catch {
      console.error('Failure risk check unavailable');
    }
  }
}

export async function checkSignupRisk(userId: string, ip: string) {
  if (!ip) return;
  try {
    const recent = await db()
      .select({ id: user.id })
      .from(user)
      .where(
        and(eq(user.ip, ip), gte(user.createdAt, new Date(Date.now() - 600000)))
      )
      .limit(3);
    if (recent.length >= 3)
      await recordEvent({
        kind: 'risk_flagged',
        userId,
        detail: { reason: 'multiple_signups_same_ip' },
      });
  } catch {
    console.error('Signup risk check unavailable');
  }
}
