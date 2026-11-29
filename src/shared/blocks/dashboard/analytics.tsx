import { getTranslations } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import {
  conversionRate,
  funnelSteps,
  type AnalyticsParams,
} from '@/shared/lib/admin-analytics';
import { generationLogTime } from '@/shared/lib/generation-log-metrics';
import { type getAdminAnalytics } from '@/shared/models/admin-analytics';

// finesse: product dashboard, existing warm-paper tokens, readable numeric tables.
const panel =
  'min-w-0 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow-hair)] sm:p-6';
const input =
  'mt-1 min-h-11 w-full min-w-0 rounded-[var(--radius-chip)] border border-[var(--line)] bg-[var(--bg)] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[var(--brand)]';
const cell = 'border-b border-[var(--line)] px-3 py-3 text-right tabular-nums';

export async function AnalyticsDashboard({
  data,
  filters,
  locale,
}: {
  data: Awaited<ReturnType<typeof getAdminAnalytics>>;
  filters: AnalyticsParams;
  locale: string;
}) {
  const t = await getTranslations('admin.analytics');
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  // Payment amounts are stored as hundredths in this site's order ledger.
  const money = (amount: number, currency: string) =>
    `${currency} ${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount / 100)}`;
  const pageHref = (page: number) => {
    const query = new URLSearchParams(
      Object.entries(filters).filter(([, v]) => v !== undefined) as [
        string,
        string,
      ][]
    );
    for (const key of ['source', 'language'] as const)
      if (filters[key] !== undefined) query.set(key, `value:${filters[key]}`);
    query.set('page', String(page));
    return `/admin?${query}`;
  };
  const metrics = [
    { label: t('total_users'), value: number(data.users.total) },
    { label: t('verified_users'), value: number(data.users.verified) },
    {
      label: t('revenue'),
      value: data.revenue.length
        ? data.revenue.map((row) => money(row.amount, row.currency)).join(' · ')
        : t('no_revenue'),
    },
    {
      label: t('orders'),
      value: number(data.revenue.reduce((sum, row) => sum + row.orders, 0)),
    },
    { label: t('credits'), value: number(data.consumption) },
    {
      label: t('generations'),
      value: number(data.tasks.total),
      note: t('generation_status', {
        success: number(data.tasks.succeeded),
        failed: number(data.tasks.failed),
        pending: number(
          data.tasks.total - data.tasks.succeeded - data.tasks.failed
        ),
      }),
    },
  ];
  return (
    <div className="mt-8 flex min-w-0 flex-col gap-6 text-[var(--text)]">
      <div>
        <h1 className="display-sm">{t('title')}</h1>
        <p className="mt-2 text-sm text-[var(--text-sub)]">{t('scope')}</p>
        <p className="mt-1 text-sm text-[var(--text-sub)]">
          {t('updated', { time: generationLogTime(data.window.now) })}
        </p>
      </div>
      <section className={panel} aria-labelledby="filters-title">
        <h2 id="filters-title" className="display-sm">
          {t('filters')}
        </h2>
        <form
          method="get"
          className="mt-4 grid min-w-0 grid-cols-1 items-end gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <label className="min-w-0 text-sm">
            {t('period')}
            <select
              name="period"
              defaultValue={data.window.period}
              className={input}
            >
              {['24h', '7', '30', 'custom'].map((p) => (
                <option key={p} value={p}>
                  {t(`periods.${p}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-sm">
            {t('from')}
            <input
              type="date"
              name="from"
              defaultValue={filters.from}
              className={input}
            />
          </label>
          <label className="min-w-0 text-sm">
            {t('to')}
            <input
              type="date"
              name="to"
              defaultValue={filters.to}
              className={input}
            />
          </label>
          <label className="min-w-0 text-sm">
            {t('source')}
            <select
              name="source"
              defaultValue={
                filters.source === undefined ? 'all' : `value:${filters.source}`
              }
              className={input}
            >
              <option value="all">{t('all')}</option>
              {Array.from(
                new Set([
                  '',
                  ...data.sources,
                  ...(filters.source !== undefined ? [filters.source] : []),
                ])
              ).map((value) => (
                <option key={value} value={`value:${value}`}>
                  {value || t('none')}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-sm">
            {t('language')}
            <select
              name="language"
              defaultValue={
                filters.language === undefined
                  ? 'all'
                  : `value:${filters.language}`
              }
              className={input}
            >
              <option value="all">{t('all')}</option>
              {Array.from(
                new Set([
                  '',
                  ...data.languages,
                  ...(filters.language !== undefined ? [filters.language] : []),
                ])
              ).map((value) => (
                <option key={value} value={`value:${value}`}>
                  {value || t('none')}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-sm">
            {t('group')}
            <select
              name="group"
              defaultValue={filters.group || 'source'}
              className={input}
            >
              <option value="source">{t('source')}</option>
              <option value="language">{t('language')}</option>
            </select>
          </label>
          <button className="btn btn-ink whitespace-nowrap" type="submit">
            {t('apply')}
          </button>
          <Link href="/admin" className="btn btn-quiet whitespace-nowrap">
            {t('reset')}
          </Link>
        </form>
        <p className="mt-3 text-sm text-[var(--text-sub)]">{t('date_hint')}</p>
        {data.window.invalid && (
          <p role="alert" className="mt-3 text-sm text-[var(--warn-ink)]">
            {t('invalid_dates')}
          </p>
        )}
      </section>
      <section aria-labelledby="metrics-title">
        <h2 id="metrics-title" className="display-sm">
          {t('metrics')}
        </h2>
        <p className="mt-2 text-sm text-[var(--text-sub)]">
          {t('metrics_note')}
        </p>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {metrics.map((metric) => (
            <div className={panel} key={metric.label}>
              <dt className="text-sm text-[var(--text-sub)]">{metric.label}</dt>
              <dd className="mt-2 break-words text-2xl font-semibold tabular-nums">
                {metric.value}
              </dd>
              {metric.note && (
                <p className="mt-2 text-sm text-[var(--text-sub)]">
                  {metric.note}
                </p>
              )}
            </div>
          ))}
        </dl>
      </section>
      <section className={panel} aria-labelledby="ai-title">
        <h2 id="ai-title" className="display-sm">
          {t('ai.title')}
        </h2>
        <p className="mt-2 text-sm text-[var(--text-sub)]">{t('ai.note')}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th scope="col" className={cell}>
                  {t('source')}
                </th>
                <th scope="col" className={cell}>
                  {t('steps.registered')}
                </th>
                <th scope="col" className={cell}>
                  {t('ai.paid')}
                </th>
                <th scope="col" className={cell}>
                  {t('paid_rate')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.aiAcquisition.map((row) => (
                <tr key={row.source}>
                  <th scope="row" className={cell}>
                    {row.source}
                  </th>
                  <td className={cell}>{number(row.registered)}</td>
                  <td className={cell}>{number(row.paid)}</td>
                  <td className={cell}>
                    {conversionRate(row.paid, row.registered)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={panel} aria-labelledby="funnel-title">
        <h2 id="funnel-title" className="display-sm">
          {t('funnel')}
        </h2>
        <p className="mt-2 text-sm text-[var(--text-sub)]">
          {t('cohort', {
            from: generationLogTime(data.window.start),
            to: generationLogTime(data.window.end),
          })}
        </p>
        <p className="mt-2 text-sm text-[var(--text-sub)]">
          {t('funnel_note')}
        </p>
        <ol className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {funnelSteps.map((step, index) => (
            <li
              className="rounded-[var(--radius-chip)] border border-[var(--line)] bg-[var(--bg-sub)] p-4"
              key={step}
            >
              <h3 className="text-sm">
                {index + 1}. {t(`steps.${step}`)}
              </h3>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {number(data.funnel[step])}
              </p>
              <p className="mt-2 text-sm text-[var(--text-sub)]">
                {index
                  ? t('previous_rate', {
                      rate: conversionRate(
                        data.funnel[step],
                        data.funnel[funnelSteps[index - 1]]
                      ),
                    })
                  : t('cohort_base')}
              </p>
            </li>
          ))}
        </ol>
      </section>
      <section className={panel} aria-labelledby="groups-title">
        <h2 id="groups-title" className="display-sm">
          {t('groups')}
        </h2>
        <p className="mt-2 text-sm text-[var(--text-sub)]">
          {t('group_note', { count: number(data.groupTotal), page: data.page })}
        </p>
        <div
          role="region"
          aria-labelledby="groups-title"
          tabIndex={0}
          className="mt-4 overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
        >
          <table className="w-full text-sm">
            <caption className="sr-only">{t('groups')}</caption>
            <thead>
              <tr>
                <th scope="col" className={`${cell} text-left`}>
                  {t(filters.group === 'language' ? 'language' : 'source')}
                </th>
                {funnelSteps.map((step) => (
                  <th scope="col" key={step} className={cell}>
                    {t(`steps.${step}`)}
                  </th>
                ))}
                <th scope="col" className={cell}>
                  {t('paid_rate')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.groups.map((row) => (
                <tr key={row.value}>
                  <th
                    scope="row"
                    className={`${cell} max-w-64 break-words text-left font-medium`}
                  >
                    {row.value || t('none')}
                  </th>
                  {funnelSteps.map((step) => (
                    <td key={step} className={cell}>
                      {number(row[step])}
                    </td>
                  ))}
                  <td className={cell}>
                    {conversionRate(row.paid, row.registered)}
                  </td>
                </tr>
              ))}
              {!data.groups.length && (
                <tr>
                  <td
                    colSpan={7}
                    className="p-6 text-center text-[var(--text-sub)]"
                  >
                    {t('empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <nav aria-label={t('pagination')} className="mt-4 flex flex-wrap gap-3">
          {data.page > 1 && (
            <Link className="btn btn-quiet" href={pageHref(data.page - 1)}>
              {t('previous')}
            </Link>
          )}
          {data.page * 50 < data.groupTotal && (
            <Link className="btn btn-quiet" href={pageHref(data.page + 1)}>
              {t('next')}
            </Link>
          )}
        </nav>
      </section>
      <section className={panel} aria-labelledby="trend-title">
        <h2 id="trend-title" className="display-sm">
          {t('trend')}
        </h2>
        <p className="mt-2 text-sm text-[var(--text-sub)]">{t('trend_note')}</p>
        <div
          role="region"
          aria-labelledby="trend-title"
          tabIndex={0}
          className="mt-4 max-h-96 overflow-auto focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
        >
          <table className="w-full text-sm">
            <caption className="sr-only">{t('trend')}</caption>
            <thead className="sticky top-0 bg-[var(--card)]">
              <tr>
                {['date', 'registered', 'paid_orders', 'generated'].map(
                  (key) => (
                    <th key={key} scope="col" className={cell}>
                      {t(`trend_columns.${key}`)}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {data.trend.map((row) => (
                <tr key={row.day}>
                  <th
                    scope="row"
                    className={`${cell} whitespace-nowrap font-medium`}
                  >
                    {row.day}
                  </th>
                  <td className={cell}>{number(row.registered)}</td>
                  <td className={cell}>{number(row.paid)}</td>
                  <td className={cell}>{number(row.generated)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
