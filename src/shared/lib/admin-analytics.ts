import {
  generationLogDate,
  generationLogWindow,
} from './generation-log-metrics';

export const ANALYTICS_DAY = 86_400_000;
export type AnalyticsParams = Partial<
  Record<
    'period' | 'from' | 'to' | 'source' | 'language' | 'group' | 'page',
    string
  >
>;

export function analyticsWindow(params: AnalyticsParams, now = new Date()) {
  const period = ['24h', '7', '30', 'custom'].includes(params.period || '')
    ? params.period!
    : '30';
  const from = generationLogDate(params.from);
  const to = generationLogDate(params.to, true);
  const invalid = period === 'custom' && (!from || !to || from > to);
  return {
    period,
    invalid,
    start:
      period === 'custom' && !invalid
        ? from!
        : new Date(
            now.getTime() -
              (period === '24h' ? 1 : period === '7' ? 7 : 30) * ANALYTICS_DAY
          ),
    end: period === 'custom' && !invalid ? to! : now,
    trendStart: generationLogWindow('30', now),
    now,
  };
}

export const funnelSteps = [
  'registered',
  'verified',
  'generated',
  'checkout',
  'paid',
] as const;
export type FunnelCounts = Record<(typeof funnelSteps)[number], number>;
export function normalizeFunnel(row: any): FunnelCounts {
  return Object.fromEntries(
    funnelSteps.map((step) => [step, Number(row?.[step] || 0)])
  ) as FunnelCounts;
}
export function conversionRate(numerator: number, denominator: number) {
  return denominator ? `${((100 * numerator) / denominator).toFixed(1)}%` : '—';
}
