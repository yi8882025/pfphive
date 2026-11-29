import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  like,
  lte,
  sql,
} from 'drizzle-orm';

import {
  CNY_PER_USD,
  revenuePerCreditUsd,
  toolConfigs,
} from '@/config/apparel';
import { aiTask, credit, user } from '@/config/db/schema';
import { db } from '@/core/db';
import { apparelFailureReasons } from '@/shared/lib/apparel-failure';
import {
  generationLogDate,
  generationLogMargin,
  generationLogWindow,
  generationLogWindowEnd,
} from '@/shared/lib/generation-log-metrics';
export { generationLogWindow } from '@/shared/lib/generation-log-metrics';

export interface GenerationLogRow {
  id: string;
  createdAt: Date;
  email: string | null;
  userId: string;
  scene: string;
  mode: string;
  costCredits: number;
  netCostCredits: number | null;
  marginUsd: number | null;
  costMicros: number | null;
  status: string;
  failureReason: string | null;
  providerTaskId: string | null;
  refunded: boolean;
}
export interface GenerationLogFilters {
  taskId?: string;
  period?: 'today' | '7' | '30';
  status?: string;
  tool?: string;
  mode?: string;
  from?: string;
  to?: string;
  email?: string;
  page?: number;
}
export const generationScenes = [
  ...Object.keys(toolConfigs),
  'recolor',
  'onmodel',
].map((tool) => `apparel-${tool}`);

export async function getGenerationLog(
  filters: GenerationLogFilters = {},
  database = db(),
  now = new Date()
) {
  const knownCost = sql`case when ${aiTask.apiCostActual} = ${true} then ${aiTask.apiCostMicros} else null end`;
  const base = and(
    inArray(aiTask.scene, generationScenes),
    eq(aiTask.provider, 'apimart')
  );
  const summaryWhere = and(
    base,
    gte(aiTask.createdAt, generationLogWindow(filters.period, now)),
    lte(aiTask.createdAt, generationLogWindowEnd(now))
  );
  const aggregate = {
    total: count(),
    succeeded: sql<number>`sum(case when ${aiTask.status} = 'success' then 1 else 0 end)`,
    failed: sql<number>`sum(case when ${aiTask.status} = 'failed' then 1 else 0 end)`,
    knownCount: sql<number>`count(${knownCost})`,
    costMicros: sql<number | null>`sum(${knownCost})`,
  };
  const [rawSummary] = await database
    .select(aggregate)
    .from(aiTask)
    .where(summaryWhere);
  const modes = await database
    .select({ mode: aiTask.processingMode, ...aggregate })
    .from(aiTask)
    .where(summaryWhere)
    .groupBy(aiTask.processingMode);
  const failures = await database
    .select({ reason: aiTask.failureReason, count: count() })
    .from(aiTask)
    .where(and(summaryWhere, eq(aiTask.status, 'failed')))
    .groupBy(aiTask.failureReason);
  const listWhere = and(
    base,
    filters.taskId ? eq(aiTask.id, filters.taskId.slice(0, 200)) : undefined,
    ['pending', 'processing', 'success', 'failed'].includes(
      filters.status || ''
    )
      ? eq(aiTask.status, filters.status!)
      : undefined,
    generationScenes.includes(`apparel-${filters.tool}`)
      ? eq(aiTask.scene, `apparel-${filters.tool}`)
      : undefined,
    ['basic', 'standard'].includes(filters.mode || '')
      ? eq(aiTask.processingMode, filters.mode!)
      : undefined,
    generationLogDate(filters.from)
      ? gte(aiTask.createdAt, generationLogDate(filters.from)!)
      : undefined,
    generationLogDate(filters.to, true)
      ? lte(aiTask.createdAt, generationLogDate(filters.to, true)!)
      : undefined,
    filters.email
      ? like(user.email, `%${filters.email.replace(/[\\%_]/g, '')}%`)
      : undefined
  );
  const [total] = await database
    .select({ count: count() })
    .from(aiTask)
    .leftJoin(user, eq(aiTask.userId, user.id))
    .where(listWhere);
  const page = Math.max(1, Math.min(1_000_000, Number(filters.page) || 1));
  // Explicit projection excludes prompt/options/taskInfo/taskResult and all image keys/URLs.
  const rows = await database
    .select({
      id: aiTask.id,
      createdAt: aiTask.createdAt,
      email: user.email,
      userId: aiTask.userId,
      scene: aiTask.scene,
      mode: aiTask.processingMode,
      costCredits: aiTask.costCredits,
      // Only a matching consumption ledger proves the net charge/refund.
      netCostCredits: sql<number | null>`case
        when ${credit.transactionType} = 'consume' and ${credit.userId} = ${aiTask.userId} and ${credit.credits} < 0 and ${credit.status} = 'deleted' then 0
        when ${credit.transactionType} = 'consume' and ${credit.userId} = ${aiTask.userId} and ${credit.credits} < 0 and ${credit.status} = 'active' then -${credit.credits}
        else null end`,
      costMicros: knownCost,
      status: aiTask.status,
      failureReason: aiTask.failureReason,
      providerTaskId: aiTask.taskId,
      refunded: sql<boolean>`case when ${credit.status} = 'deleted' and ${credit.transactionType} = 'consume' and ${credit.userId} = ${aiTask.userId} and ${credit.credits} < 0 then 1 else 0 end`,
    })
    .from(aiTask)
    .leftJoin(user, eq(aiTask.userId, user.id))
    .leftJoin(credit, eq(aiTask.creditId, credit.id))
    .where(listWhere)
    .orderBy(desc(aiTask.createdAt), desc(aiTask.id))
    .limit(20)
    .offset((page - 1) * 20);
  const normalize = (item: any) => ({
    total: Number(item?.total || 0),
    succeeded: Number(item?.succeeded || 0),
    failed: Number(item?.failed || 0),
    knownCount: Number(item?.knownCount || 0),
    costUsd:
      item?.costMicros === null || item?.costMicros === undefined
        ? null
        : Number(item.costMicros) / 1_000_000,
    missingCount: Number(item?.total || 0) - Number(item?.knownCount || 0),
    averageUsd: Number(item?.knownCount)
      ? Number(item.costMicros) / 1_000_000 / Number(item.knownCount)
      : null,
  });
  const summary = normalize(rawSummary);
  return {
    summary,
    modes: (modes as { mode: string }[]).map((item: any) => ({
      mode: item.mode,
      ...normalize(item),
    })),
    failures: apparelFailureReasons.map((reason) => ({
      reason,
      count: failures.reduce(
        (sum: number, item: any) =>
          sum + ((item.reason || 'other') === reason ? Number(item.count) : 0),
        0
      ),
    })),
    rows: rows.map((row: Omit<GenerationLogRow, 'marginUsd'>) => ({
      ...row,
      marginUsd: generationLogMargin(
        row.netCostCredits === null ? null : Number(row.netCostCredits),
        row.costMicros === null ? null : Number(row.costMicros)
      ),
    })) as GenerationLogRow[],
    total: Number(total?.count || 0),
    page,
    cnyPerUsd: CNY_PER_USD,
    revenuePerCreditUsd,
  };
}
export type GenerationLogData = Awaited<ReturnType<typeof getGenerationLog>>;
