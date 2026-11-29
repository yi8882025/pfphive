import { and, count, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';

import {
  AI_SOURCE_ALIASES,
  normalizeAcquisitionSource,
} from '@/shared/lib/acquisition';
import { envConfigs } from '@/config';
import * as sqlite from '@/config/db/schema.sqlite';
import * as postgres from '@/config/db/schema.postgres';
import * as mysql from '@/config/db/schema.mysql';
import { db } from '@/core/db';
import {
  ANALYTICS_DAY,
  analyticsWindow,
  normalizeFunnel,
  type AnalyticsParams,
} from '@/shared/lib/admin-analytics';

/** SQL aggregates only. No prompts, task results, storage keys or customer image URLs. */
export async function getAdminAnalytics(
  params: AnalyticsParams = {},
  database = db(),
  now = new Date(),
  provider = envConfigs.database_provider
) {
  // Use each dialect's timestamp encoder (SQLite milliseconds vs PostgreSQL timestamps).
  const { user, order, aiTask, credit } =
    provider === 'postgresql'
      ? postgres
      : provider === 'mysql'
        ? mysql
        : sqlite;
  const window = analyticsWindow(params, now);
  const dimensions = and(
    params.source !== undefined ? eq(user.utmSource, params.source) : undefined,
    params.language !== undefined ? eq(user.locale, params.language) : undefined
  );
  const cohort = and(
    dimensions,
    gte(user.createdAt, window.start),
    lte(user.createdAt, window.end)
  );
  const last30 = new Date(now.getTime() - 30 * ANALYTICS_DAY);
  const periodWhere = (column: any, start = last30) =>
    and(gte(column, start), lte(column, now), dimensions);
  const generation = (correlated = false) =>
    and(
      eq(aiTask.scene, 'anime-avatar'),
      eq(aiTask.provider, 'apimart'),
      correlated ? eq(aiTask.userId, user.id) : undefined,
      lte(aiTask.createdAt, now)
    );
  const verified = eq(user.emailVerified, true);
  const generated = sql`exists (select 1 from ${aiTask} where ${generation(true)})`;
  // Dates in correlated raw SQL must also use dialect encoders, not string literals on SQLite.
  const orderExists = (paid: boolean) =>
    sql`exists (select 1 from ${order} where ${and(eq(order.userId, user.id), lte(order.createdAt, now), paid ? eq(order.status, 'paid') : undefined)})`;
  const stages: Record<string, SQL | undefined> = {
    registered: undefined,
    verified,
    generated: and(verified, generated),
    checkout: and(verified, generated, orderExists(false)),
    paid: and(verified, generated, orderExists(true)),
  };
  const counts = Object.fromEntries(
    Object.entries(stages).map(([key, condition]) => [
      key,
      condition
        ? sql<number>`coalesce(sum(case when ${condition} then 1 else 0 end), 0)`
        : count(),
    ])
  );
  const groupColumn =
    params.group === 'language' ? user.locale : user.utmSource;
  const page = Math.max(
    1,
    Math.min(1_000_000, Math.floor(Number(params.page) || 1))
  );
  const currency = sql<string>`upper(coalesce(nullif(${order.paymentCurrency}, ''), ${order.currency}))`;
  const daily = (column: any) =>
    provider === 'postgresql'
      ? sql<string>`to_char(${column} + interval '8 hours', 'YYYY-MM-DD')`
      : provider === 'mysql'
        ? sql<string>`date_format(date_add(${column}, interval 8 hour), '%Y-%m-%d')`
        : sql<string>`strftime('%Y-%m-%d', ${column} / 1000, 'unixepoch', '+8 hours')`;
  const paidWhere = (start = last30) =>
    and(eq(order.status, 'paid'), periodWhere(order.paidAt, start));
  const [
    users,
    revenue,
    consumption,
    tasks,
    totals,
    groups,
    groupCount,
    sources,
    languages,
    signupsDaily,
    paidDaily,
    tasksDaily,
    aiSources,
  ] = await Promise.all([
    database
      .select({
        total: count(),
        verified: sql<number>`coalesce(sum(case when ${verified} then 1 else 0 end), 0)`,
      })
      .from(user)
      .where(and(dimensions, lte(user.createdAt, now))),
    database
      .select({
        currency,
        amount: sql<number>`sum(coalesce(${order.paymentAmount}, ${order.amount}))`,
        orders: count(),
      })
      .from(order)
      .innerJoin(user, eq(order.userId, user.id))
      .where(paidWhere())
      .groupBy(currency)
      .orderBy(currency),
    database
      .select({ amount: sql<number>`coalesce(sum(-${credit.credits}), 0)` })
      .from(credit)
      .innerJoin(user, eq(credit.userId, user.id))
      .where(
        and(
          periodWhere(credit.createdAt),
          eq(credit.transactionType, 'consume'),
          eq(credit.status, 'active')
        )
      ),
    database
      .select({
        total: count(),
        succeeded: sql<number>`coalesce(sum(case when ${aiTask.status} = 'success' then 1 else 0 end), 0)`,
        failed: sql<number>`coalesce(sum(case when ${aiTask.status} = 'failed' then 1 else 0 end), 0)`,
      })
      .from(aiTask)
      .innerJoin(user, eq(aiTask.userId, user.id))
      .where(and(periodWhere(aiTask.createdAt), generation())),
    database.select(counts).from(user).where(cohort),
    database
      .select({ value: groupColumn, ...counts })
      .from(user)
      .where(cohort)
      .groupBy(groupColumn)
      .orderBy(desc(count()), groupColumn)
      .limit(50)
      .offset((page - 1) * 50),
    database
      .select({ total: sql<number>`count(distinct ${groupColumn})` })
      .from(user)
      .where(cohort),
    database
      .select({ value: user.utmSource })
      .from(user)
      .groupBy(user.utmSource)
      .orderBy(user.utmSource)
      .limit(100),
    database
      .select({ value: user.locale })
      .from(user)
      .groupBy(user.locale)
      .orderBy(user.locale)
      .limit(100),
    database
      .select({ day: daily(user.createdAt), total: count() })
      .from(user)
      .where(periodWhere(user.createdAt, window.trendStart))
      .groupBy(daily(user.createdAt)),
    database
      .select({ day: daily(order.paidAt), total: count() })
      .from(order)
      .innerJoin(user, eq(order.userId, user.id))
      .where(paidWhere(window.trendStart))
      .groupBy(daily(order.paidAt)),
    database
      .select({ day: daily(aiTask.createdAt), total: count() })
      .from(aiTask)
      .innerJoin(user, eq(aiTask.userId, user.id))
      .where(
        and(periodWhere(aiTask.createdAt, window.trendStart), generation())
      )
      .groupBy(daily(aiTask.createdAt)),
    database
      .select({
        source: user.utmSource,
        registered: count(),
        paid: sql<number>`coalesce(sum(case when exists (select 1 from ${order} where ${and(eq(order.userId, user.id), eq(order.status, 'paid'), eq(order.paymentEnvironment, 'prod'), lte(order.paidAt, now))}) then 1 else 0 end), 0)`,
      })
      .from(user)
      .where(
        and(
          cohort,
          sql`lower(${user.utmSource}) in (${sql.join(
            Object.values(AI_SOURCE_ALIASES)
              .flat()
              .map((alias) => sql`${alias}`),
            sql`, `
          )})`
        )
      )
      .groupBy(user.utmSource),
  ]);
  const aiAcquisition = Object.keys(AI_SOURCE_ALIASES).map((source) => {
    const rows = aiSources.filter(
      (row: any) => normalizeAcquisitionSource(row.source) === source
    );
    return {
      source,
      registered: rows.reduce(
        (n: number, row: any) => n + Number(row.registered),
        0
      ),
      paid: rows.reduce((n: number, row: any) => n + Number(row.paid), 0),
    };
  });
  const dayCount = (rows: any[], day: string) =>
    Number(rows.find((row) => row.day === day)?.total || 0);
  return {
    window,
    aiAcquisition,
    users: {
      total: Number(users[0]?.total || 0),
      verified: Number(users[0]?.verified || 0),
    },
    revenue: revenue.map((row: any) => ({
      currency: row.currency,
      amount: Number(row.amount),
      orders: Number(row.orders),
    })) as { currency: string; amount: number; orders: number }[],
    consumption: Number(consumption[0]?.amount || 0),
    tasks: {
      total: Number(tasks[0]?.total || 0),
      succeeded: Number(tasks[0]?.succeeded || 0),
      failed: Number(tasks[0]?.failed || 0),
    },
    funnel: normalizeFunnel(totals[0]),
    groups: groups.map((row: any) => ({
      value: String(row.value),
      ...normalizeFunnel(row),
    })) as ({ value: string } & ReturnType<typeof normalizeFunnel>)[],
    groupTotal: Number(groupCount[0]?.total || 0),
    page,
    sources: sources.map((row: any) => row.value as string),
    languages: languages.map((row: any) => row.value as string),
    trend: Array.from({ length: 30 }, (_, i) => {
      const day = new Date(
        window.trendStart.getTime() + i * ANALYTICS_DAY + 8 * 3600000
      )
        .toISOString()
        .slice(0, 10);
      return {
        day,
        registered: dayCount(signupsDaily, day),
        paid: dayCount(paidDaily, day),
        generated: dayCount(tasksDaily, day),
      };
    }),
  };
}
