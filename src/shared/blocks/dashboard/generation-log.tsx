import { TaskImages } from './task-images';

import { generationLogTime } from '@/shared/lib/generation-log-metrics';
import type {
  GenerationLogData,
  GenerationLogFilters,
} from '@/shared/models/generation-log';

export function GenerationLogView({
  data,
  filters,
  t,
  locale = 'en',
  canViewImages = false,
}: {
  canViewImages?: boolean;
  data: GenerationLogData;
  locale?: string;
  filters: GenerationLogFilters;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const money = (value: number | null) =>
    value === null ? t('unknown') : `$${value.toFixed(4)}`;
  const field =
    'border-input bg-background text-foreground w-full rounded-md border px-3 py-2';
  const summary = data.summary;
  const filterParams = new URLSearchParams(
    Object.entries(filters)
      .filter(([key, value]) => key !== 'page' && value !== undefined)
      .map(([key, value]) => [key, String(value)])
  );
  const pageLink = (page: number) => {
    const next = new URLSearchParams(filterParams);
    next.set('page', String(page));
    return `?${next}`;
  };
  return (
    <div className="min-w-0 space-y-6">
      <p className="text-muted-foreground text-sm">{t('privacy')}</p>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" method="get">
        <label>
          {t('period')}
          <select
            name="period"
            defaultValue={filters.period || '7'}
            className={field}
          >
            <option value="today">{t('today')}</option>
            <option value="7">{t('seven')}</option>
            <option value="30">{t('thirty')}</option>
          </select>
        </label>
        <label>
          {t('status')}
          <select
            name="status"
            defaultValue={filters.status || ''}
            className={field}
          >
            <option value="">{t('all')}</option>
            {['pending', 'processing', 'success', 'failed'].map((status) => (
              <option key={status} value={status}>
                {t(`statuses.${status}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('tool')}
          <select
            name="tool"
            defaultValue={filters.tool || ''}
            className={field}
          >
            <option value="">{t('all')}</option>
            {['ghost', 'flatlay', 'recolor', 'onmodel'].map((tool) => (
              <option key={tool} value={tool}>
                {t(`tools.${tool}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('mode')}
          <select
            name="mode"
            defaultValue={filters.mode || ''}
            className={field}
          >
            <option value="">{t('all')}</option>
            {['basic', 'standard'].map((mode) => (
              <option key={mode} value={mode}>
                {t(`modes.${mode}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('from')}
          <input
            name="from"
            type="date"
            defaultValue={filters.from}
            className={field}
          />
        </label>
        <label>
          {t('to')}
          <input
            name="to"
            type="date"
            defaultValue={filters.to}
            className={field}
          />
        </label>
        <label>
          {t('email')}
          <input
            name="email"
            type="search"
            defaultValue={filters.email}
            className={field}
          />
        </label>
        <button type="submit" className="btn btn-blue self-end">
          {t('filter')}
        </button>
      </form>
      <p className="text-muted-foreground text-sm">{t('utc')}</p>
      <section
        aria-label={t('summary')}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[
          [t('total'), summary.total],
          [t('succeeded'), summary.succeeded],
          [t('failed'), summary.failed],
          [
            t('failure_rate'),
            `${summary.total ? ((summary.failed / summary.total) * 100).toFixed(1) : '0'}%`,
          ],
        ].map(([label, value]) => (
          <div key={label} className="bg-card rounded-xl border p-4">
            <div className="text-muted-foreground text-sm">{label}</div>
            <strong className="display-sm">{value}</strong>
          </div>
        ))}
      </section>
      <section className="bg-card rounded-xl border p-4" aria-label={t('cost')}>
        <h2 className="display-sm">{t('cost')}</h2>
        <p>
          {t(summary.missingCount ? 'known_subtotal' : 'actual_total')}:{' '}
          <strong>{money(summary.costUsd)}</strong>
          {summary.costUsd !== null && (
            <span>
              {' '}
              · {t('approximately')} ¥
              {(summary.costUsd * data.cnyPerUsd).toFixed(2)}
            </span>
          )}
        </p>
        <p>
          {t('average')}: {money(summary.averageUsd)} · {t('coverage')}:{' '}
          {summary.knownCount}/{summary.total} · {t('missing')}:{' '}
          {summary.missingCount}
        </p>
        <p className="text-muted-foreground text-sm">{t('cost_note')}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {['basic', 'standard'].map((mode) => {
            const row = data.modes.find((row) => row.mode === mode);
            return (
              <div key={mode} className="rounded-lg border p-3">
                <h3>{t(`modes.${mode}`)}</h3>
                <p>
                  {t('total')}: {row?.total || 0} · {t('cost')}:{' '}
                  {money(row?.costUsd ?? null)}
                </p>
                <p>
                  {t('average')}: {money(row?.averageUsd ?? null)} ·{' '}
                  {t('coverage')}: {row?.knownCount || 0}/{row?.total || 0}
                </p>
              </div>
            );
          })}
        </div>
      </section>
      <section
        className="bg-card rounded-xl border p-4"
        aria-label={t('failures')}
      >
        <h2 className="display-sm">{t('failures')}</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {data.failures.map((row) => (
            <p key={row.reason}>
              {t(`reasons.${row.reason}`)}: {row.count}
            </p>
          ))}
        </div>
      </section>
      <section aria-label={t('logs')} className="space-y-3">
        <h2 className="display-sm">{t('logs')}</h2>
        <p className="text-muted-foreground text-sm">
          {t('margin_note', { revenue: data.revenuePerCreditUsd.toFixed(2) })}
        </p>
        {!data.rows.length && <p>{t('empty')}</p>}
        {data.rows.map((row) => (
          <article
            key={row.id}
            className={`rounded-xl border p-4 ${row.status === 'failed' && !row.refunded ? 'border-primary bg-primary/10 text-primary-ink' : 'bg-card'}`}
          >
            {row.status === 'failed' && !row.refunded && (
              <p className="mb-2 font-semibold">{t('unrefunded_warning')}</p>
            )}
            <dl className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [t('time'), generationLogTime(row.createdAt)],
                [
                  t('email'),
                  <a
                    key={row.userId}
                    className="link-u"
                    href={`${locale === 'en' ? '' : `/${locale}`}/admin/users/${encodeURIComponent(row.userId)}`}
                  >
                    {row.email || row.userId}
                  </a>,
                ],
                [t('tool'), t(`tools.${row.scene.replace('apparel-', '')}`)],
                [
                  t('mode'),
                  t(`modes.${row.mode === 'standard' ? 'standard' : 'basic'}`),
                ],
                [t('credits'), row.costCredits],
                [
                  t('net_credits'),
                  row.netCostCredits === null
                    ? t('unknown')
                    : Number(row.netCostCredits),
                ],
                [t('margin'), money(row.marginUsd)],
                [
                  t('cost'),
                  money(
                    row.costMicros === null
                      ? null
                      : Number(row.costMicros) / 1_000_000
                  ),
                ],
                [t('status'), t(`statuses.${row.status}`)],
                [
                  t('refund'),
                  row.status === 'failed'
                    ? t(row.refunded ? 'refunded' : 'not_refunded')
                    : t('not_applicable'),
                ],
                [
                  t('reason'),
                  row.status === 'failed'
                    ? t(`reasons.${row.failureReason || 'other'}`)
                    : '—',
                ],
                [t('provider_task_id'), row.providerTaskId || '—'],
                [t('task_id'), row.id],
              ].map(([label, value]) => (
                <div key={String(label)} className="min-w-0">
                  <dt className="text-sm">{label}</dt>
                  <dd className="break-all">{value}</dd>
                </div>
              ))}
            </dl>
            {canViewImages && (
              <TaskImages
                id={row.id}
                labels={{
                  open: t('view_images'),
                  input: t('input_image'),
                  output: t('output_image'),
                  reference: t('reference_image'),
                  unavailable: t('image_unavailable'),
                }}
              />
            )}
          </article>
        ))}
        <nav aria-label={t('pagination')} className="flex flex-wrap gap-4">
          <span>
            {t('page')} {data.page} · {t('total')} {data.total}
          </span>
          {data.page > 1 && (
            <a className="link-u" href={pageLink(data.page - 1)}>
              {t('previous')}
            </a>
          )}
          {data.page * 20 < data.total && (
            <a className="link-u" href={pageLink(data.page + 1)}>
              {t('next')}
            </a>
          )}
        </nav>
      </section>
    </div>
  );
}
