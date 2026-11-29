import {
  events,
  isEventKind,
  filterEventDetail,
  EventKind,
} from '@/config/events';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
  notExists,
  ne,
  inArray,
} from 'drizzle-orm';

import { aiTask, credit, order, user, userEvent } from '@/config/db/schema';
import { db } from '@/core/db';

export interface UserActivity {
  key: string;
  at: Date;
  kind: string;
  reference: string;
  status?: string;
  amount?: number;
  currency?: string;
  scene?: string;
  mode?: string;
  reason?: string | null;
  refunded?: number | null;
  estimated?: boolean;
  detail?: Record<string, string | number | boolean>;
  color?: string;
  href?: string;
  first?: boolean;
}

export function parseActivityCursor(value?: string) {
  if (!value || value.length > 500) return undefined;
  const match = /^(\d+)~(.+)$/.exec(value);
  if (!match) return undefined;
  const at = new Date(Number(match[1]));
  return Number.isFinite(at.getTime()) ? { at, key: match[2] } : undefined;
}

// Each indexed source reads at most 21 rows. Cursor ordering is (time, kind:id),
// including ties; no unbounded history read.
export async function getUserActivity(
  id: string,
  direction = 'desc',
  rawCursor?: string,
  database = db()
) {
  const cursor = parseActivityCursor(rawCursor);
  const ascending = direction === 'asc';
  const compare = ascending ? gt : lt;
  const sort = ascending ? asc : desc;
  function absent(eventId: any) {
    return notExists(
      database
        .select({ id: userEvent.id })
        .from(userEvent)
        .where(and(eq(userEvent.userId, id), eq(userEvent.id, eventId)))
    );
  }
  async function source(
    table: any,
    at: any,
    reference: any,
    kind: string,
    where: any,
    extra: any = {}
  ) {
    const key = sql`${kind} || ':' || ${reference}`;
    const rows = await database
      .select({ at, reference, ...extra })
      .from(table)
      .where(
        and(
          where,
          // Exclude fallback BEFORE pagination; event rows outside this page still
          // suppress their legacy counterpart. Deterministic event IDs are portable SQL.
          kind === 'signup' ? absent(sql`'signup:' || ${user.id}`) : undefined,
          kind === 'order_created'
            ? absent(sql`'checkout:' || ${order.orderNo}`)
            : undefined,
          kind === 'order_paid'
            ? absent(sql`'paid:' || ${order.orderNo}`)
            : undefined,
          kind === 'order_refunded'
            ? absent(sql`'refund:' || ${order.orderNo}`)
            : undefined,
          kind === 'credit_return'
            ? notExists(
                database
                  .select({ id: userEvent.id })
                  .from(userEvent)
                  .innerJoin(aiTask, eq(aiTask.creditId, credit.id))
                  .where(
                    and(
                      eq(userEvent.userId, id),
                      eq(userEvent.id, sql`'generate_failed:' || ${aiTask.id}`)
                    )
                  )
              )
            : undefined,
          kind === 'credit'
            ? and(
                absent(sql`'grant:' || ${credit.id}`),
                or(
                  ne(credit.transactionScene, 'refund_clawback'),
                  isNull(credit.transactionScene),
                  absent(sql`'refund:' || ${credit.orderNo}`)
                )
              )
            : undefined,
          kind === 'task'
            ? notExists(
                database
                  .select({ id: userEvent.id })
                  .from(userEvent)
                  .where(
                    and(
                      eq(userEvent.userId, id),
                      or(
                        eq(
                          userEvent.id,
                          sql`'generate_success:' || ${aiTask.id}`
                        ),
                        eq(
                          userEvent.id,
                          sql`'generate_failed:' || ${aiTask.id}`
                        ),
                        and(
                          inArray(aiTask.status, ['pending', 'processing']),
                          eq(
                            userEvent.id,
                            sql`'generate_start:' || ${aiTask.id}`
                          )
                        )
                      )
                    )
                  )
              )
            : undefined,
          cursor
            ? or(
                compare(at, cursor.at),
                and(eq(at, cursor.at), compare(key, cursor.key))
              )
            : undefined
        )
      )
      .orderBy(sort(at), sort(reference))
      .limit(21);
    return rows.map(
      (row: any): UserActivity => ({
        ...row,
        key: `${kind}:${row.reference}`,
        kind,
        color:
          kind === 'order_paid' || (kind === 'credit' && row.status === 'grant')
            ? 'green'
            : kind === 'order_refunded' ||
                (kind === 'task' && row.status === 'failed')
              ? 'red'
              : kind === 'order_created'
                ? 'amber'
                : 'gray',
        href: kind.startsWith('order_')
          ? `/admin/payments?orderNo=${encodeURIComponent(row.reference)}`
          : kind === 'task'
            ? `/admin/ai-tasks?taskId=${encodeURIComponent(row.reference)}`
            : undefined,
      })
    );
  }
  const refunded = and(
    eq(credit.transactionType, 'consume'),
    eq(credit.status, 'deleted'),
    lt(credit.credits, 0)
  );
  const [signup, ledger, returns, created, paid, refunds, tasks] =
    await Promise.all([
      source(user, user.createdAt, user.id, 'signup', eq(user.id, id)),
      source(
        credit,
        credit.createdAt,
        credit.id,
        'credit',
        eq(credit.userId, id),
        {
          status: credit.transactionType,
          amount: credit.credits,
          scene: credit.transactionScene,
        }
      ),
      // Existing refunds mark consumption deleted and update updatedAt; deletedAt
      // is not populated by that path. Label this last-update timestamp honestly.
      source(
        credit,
        credit.updatedAt,
        credit.id,
        'credit_return',
        and(eq(credit.userId, id), refunded),
        {
          amount: sql<number>`-${credit.credits}`,
          estimated: sql<boolean>`true`,
        }
      ),
      source(
        order,
        order.createdAt,
        order.orderNo,
        'order_created',
        eq(order.userId, id),
        { status: order.status, amount: order.amount, currency: order.currency }
      ),
      source(
        order,
        order.paidAt,
        order.orderNo,
        'order_paid',
        and(eq(order.userId, id), isNotNull(order.paidAt)),
        {
          amount: sql<number>`coalesce(${order.paymentAmount}, ${order.amount})`,
          currency: sql<string>`coalesce(nullif(${order.paymentCurrency}, ''), ${order.currency})`,
        }
      ),
      source(
        order,
        order.refundedAt,
        order.orderNo,
        'order_refunded',
        and(eq(order.userId, id), isNotNull(order.refundedAt)),
        {
          amount: order.refundAmount,
          currency: sql<string>`coalesce(nullif(${order.paymentCurrency}, ''), ${order.currency})`,
        }
      ),
      source(
        aiTask,
        aiTask.createdAt,
        aiTask.id,
        'task',
        eq(aiTask.userId, id),
        {
          status: aiTask.status,
          amount: aiTask.costCredits,
          scene: aiTask.scene,
          mode: aiTask.processingMode,
          reason: aiTask.failureReason,
          refunded: sql<
            number | null
          >`(select case when c.status = 'deleted' then -c.credits else 0 end from credit c where c.id = ${aiTask.creditId} and c.user_id = ${aiTask.userId} and c.transaction_type = 'consume' and c.credits < 0)`,
        }
      ),
    ]);
  const recordedKey = sql`'event:' || ${userEvent.id}`;
  const recordedRows = await database
    .select()
    .from(userEvent)
    .where(
      and(
        eq(userEvent.userId, id),
        cursor
          ? or(
              compare(userEvent.createdAt, cursor.at),
              and(
                eq(userEvent.createdAt, cursor.at),
                compare(recordedKey, cursor.key)
              )
            )
          : undefined
      )
    )
    .orderBy(sort(userEvent.createdAt), sort(userEvent.id))
    .limit(21);
  const firsts = await getUserFirsts(id, database);
  const recorded: UserActivity[] = recordedRows
    .filter((row: any) => isEventKind(row.kind))
    .map((row: any) => {
      let detail = {};
      try {
        detail = filterEventDetail(row.kind, JSON.parse(row.detail));
      } catch {}
      const d = detail as Record<string, string | number | boolean>;
      const kind = row.kind as EventKind;
      const taskEvent = [
        'generate_start',
        'generate_success',
        'generate_failed',
      ].includes(kind);
      const orderEvent = [
        'checkout_start',
        'checkout_cancel',
        'payment_success',
        'payment_failed',
        'refund',
      ].includes(kind);
      return {
        key: `event:${row.id}`,
        at: row.createdAt,
        kind,
        reference: '',
        detail: d,
        color: events[kind].color,
        href:
          taskEvent && d.taskId
            ? `/admin/ai-tasks?taskId=${encodeURIComponent(String(d.taskId))}`
            : orderEvent && d.orderNo
              ? `/admin/payments?orderNo=${encodeURIComponent(String(d.orderNo))}`
              : undefined,
        first:
          kind === 'generate_success'
            ? row.id === `generate_success:${firsts.taskId}`
            : kind === 'payment_success'
              ? row.id === `paid:${firsts.orderNo}`
              : false,
      };
    });
  const rows = [
    ...signup,
    ...ledger,
    ...returns,
    ...created,
    ...paid,
    ...refunds,
    ...tasks,
    ...recorded,
  ].sort((a, b) => {
    const delta =
      a.at.getTime() - b.at.getTime() ||
      (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    return ascending ? delta : -delta;
  });
  for (const row of rows) {
    if (
      row.kind === 'task' &&
      row.reference === firsts.taskId &&
      row.status === 'success'
    )
      row.first = true;
    if (row.kind === 'order_paid' && row.reference === firsts.orderNo)
      row.first = true;
  }
  const page = rows.slice(0, 20);
  const last = page.at(-1);
  return {
    rows: page,
    next:
      rows.length > 20 && last ? `${last.at.getTime()}~${last.key}` : undefined,
  };
}

export async function getAdminUserDetail(id: string, database = db()) {
  // Never select image, prompts, options, provider results, checkout payloads,
  // or free-form descriptions/metadata: these may contain private URLs.
  const [profile] = await database
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      utmSource: user.utmSource,
      locale: user.locale,
    })
    .from(user)
    .where(eq(user.id, id));
  if (!profile) return null;
  const [balances, totals, generations, payments, refunds] = await Promise.all([
    database
      .select({
        value: sql<number>`coalesce(sum(${credit.remainingCredits}), 0)`,
      })
      .from(credit)
      .where(
        and(
          eq(credit.userId, id),
          eq(credit.transactionType, 'grant'),
          eq(credit.status, 'active'),
          gt(credit.remainingCredits, 0),
          or(isNull(credit.expiresAt), gt(credit.expiresAt, new Date()))
        )
      ),
    database.select({ value: count() }).from(order).where(eq(order.userId, id)),
    database
      .select({
        total: count(),
        success: sql<number>`coalesce(sum(case when ${aiTask.status} = 'success' then 1 else 0 end), 0)`,
        failed: sql<number>`coalesce(sum(case when ${aiTask.status} = 'failed' then 1 else 0 end), 0)`,
      })
      .from(aiTask)
      .where(eq(aiTask.userId, id)),
    database
      .select({
        currency: sql<string>`coalesce(nullif(${order.paymentCurrency}, ''), ${order.currency})`,
        amount: sql<number>`sum(coalesce(${order.paymentAmount}, ${order.amount}))`,
      })
      .from(order)
      .where(and(eq(order.userId, id), eq(order.status, 'paid')))
      .groupBy(
        sql`coalesce(nullif(${order.paymentCurrency}, ''), ${order.currency})`
      ),
    database
      .select({
        currency: sql<string>`coalesce(nullif(${order.paymentCurrency}, ''), ${order.currency})`,
        amount: sql<number>`sum(coalesce(${order.refundAmount}, ${order.paymentAmount}, ${order.amount}))`,
      })
      .from(order)
      .where(and(eq(order.userId, id), eq(order.status, 'refunded')))
      .groupBy(
        sql`coalesce(nullif(${order.paymentCurrency}, ''), ${order.currency})`
      ),
  ]);
  return {
    refunds: refunds as { currency: string; amount: number }[],
    profile,
    balance: Number(balances[0].value),
    orders: Number(totals[0].value),
    generations: generations[0] as {
      total: number;
      success: number;
      failed: number;
    },
    payments: payments as { currency: string; amount: number }[],
  };
}

export async function getUserFirsts(id: string, database = db()) {
  const [visits, tasks, payments, verified] = await Promise.all([
    database
      .select({ detail: userEvent.detail })
      .from(userEvent)
      .where(and(eq(userEvent.userId, id), eq(userEvent.kind, 'visit')))
      .orderBy(asc(userEvent.createdAt))
      .limit(1),
    database
      .select({
        id: aiTask.id,
        at: sql`coalesce(${userEvent.createdAt}, ${aiTask.createdAt})`.mapWith(
          aiTask.createdAt
        ),
      })
      .from(aiTask)
      .leftJoin(
        userEvent,
        and(
          eq(userEvent.userId, id),
          eq(userEvent.id, sql`'generate_success:' || ${aiTask.id}`)
        )
      )
      .where(and(eq(aiTask.userId, id), eq(aiTask.status, 'success')))
      .orderBy(
        asc(sql`coalesce(${userEvent.createdAt}, ${aiTask.createdAt})`),
        asc(aiTask.id)
      )
      .limit(1),
    database
      .select({ id: order.orderNo, at: order.paidAt })
      .from(order)
      .where(and(eq(order.userId, id), isNotNull(order.paidAt)))
      .orderBy(asc(order.paidAt), asc(order.orderNo))
      .limit(1),
    database
      .select({ id: userEvent.id })
      .from(userEvent)
      .where(
        and(eq(userEvent.userId, id), eq(userEvent.kind, 'email_verified'))
      )
      .limit(1),
  ]);
  let visit: Record<string, string | number | boolean> = {};
  try {
    visit = filterEventDetail('visit', JSON.parse(visits[0]?.detail || '{}'));
  } catch {}
  return {
    visit,
    taskId: tasks[0]?.id,
    generatedAt: tasks[0]?.at,
    orderNo: payments[0]?.id,
    paidAt: payments[0]?.at,
    hasVerification: Boolean(verified.length),
  };
}
