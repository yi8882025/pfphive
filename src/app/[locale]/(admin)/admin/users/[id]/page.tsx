import { userActivityDescription } from '@/shared/lib/user-activity-description';
import { RefundLink } from '@/shared/blocks/payment/refund-link';
import { getOrders } from '@/shared/models/order';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { PERMISSIONS, requirePermission } from '@/core/rbac';
import { Header, Main, MainHeader } from '@/shared/blocks/dashboard';
import { CopyUserId } from '@/shared/blocks/table/copy-user-id';
import { generationLogTime } from '@/shared/lib/generation-log-metrics';
import {
  getAdminUserDetail,
  getUserActivity,
  getUserFirsts,
} from '@/shared/models/admin-user-detail';
import { getSignUser } from '@/shared/models/user';
import { getUserRoles, hasPermission } from '@/shared/services/rbac';

export default async function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ order?: string; cursor?: string }>;
}) {
  const { locale, id } = await params;
  // Financial/task data must not become readable with users.read alone.
  for (const code of [
    PERMISSIONS.USERS_READ,
    PERMISSIONS.CREDITS_READ,
    PERMISSIONS.PAYMENTS_READ,
    PERMISSIONS.AITASKS_READ,
  ]) {
    await requirePermission({
      code,
      locale,
      redirectUrl: '/admin/no-permission',
    });
  }
  const detail = await getAdminUserDetail(id);
  if (!detail) notFound();
  const t = await getTranslations('admin.users');
  const log = await getTranslations('admin.generation-log');
  const { order, cursor } = await searchParams;
  const direction = order === 'asc' ? 'asc' : 'desc';
  const [activity, roles, operator] = await Promise.all([
    getUserActivity(id, direction, cursor),
    getUserRoles(id),
    getSignUser(),
  ]);
  const [canEdit, canGrant] = await Promise.all([
    hasPermission(operator!.id, PERMISSIONS.USERS_WRITE),
    hasPermission(operator!.id, PERMISSIONS.CREDITS_WRITE),
  ]);
  const canRefund = await hasPermission(
    operator!.id,
    PERMISSIONS.PAYMENTS_REFUND
  );
  const payments = await getOrders({ userId: id, limit: 20 });
  const refundText = await getTranslations('admin.payments.refund');
  const profile = detail.profile;
  const firsts = await getUserFirsts(id);
  const money = (amount: number, currency: string) => {
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
      }).format(amount / 100);
    } catch {
      return `${currency} ${(amount / 100).toFixed(2)}`;
    }
  };
  const known = (
    value: string | undefined,
    values: string[],
    prefix: string
  ) =>
    value && values.includes(value)
      ? log(`${prefix}.${value}`)
      : t('detail.unknown');
  return (
    <>
      <Header
        crumbs={[
          { title: t('list.crumbs.admin'), url: '/admin' },
          { title: t('list.crumbs.users'), url: '/admin/users' },
          { title: t('detail.title'), is_active: true },
        ]}
      />
      <Main>
        <MainHeader title={t('detail.title')} />
        <div className="min-w-0 space-y-6">
          <section
            className="bg-card rounded-xl border p-4"
            aria-label={t('detail.profile')}
          >
            <h2 className="display-sm break-all">{profile.name}</h2>
            <dl className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                [t('fields.email'), profile.email],
                [
                  t('fields.email_verified'),
                  t(profile.emailVerified ? 'detail.yes' : 'detail.no'),
                ],
                [t('fields.created_at'), generationLogTime(profile.createdAt)],
                [t('fields.utm_source'), profile.utmSource || t('detail.none')],
                [t('fields.locale'), profile.locale || t('detail.none')],
                [
                  t('fields.roles'),
                  roles.map((role) => role.title).join(', ') ||
                    t('detail.none'),
                ],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-muted-foreground text-sm">{label}</dt>
                  <dd className="break-all">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4">
              <CopyUserId
                id={id}
                label={t('detail.copy_id')}
                copied={t('detail.copied')}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {canEdit && (
                <Link
                  className="btn btn-quiet"
                  href={`/admin/users/${encodeURIComponent(id)}/edit-roles`}
                >
                  {t('list.buttons.edit_roles')}
                </Link>
              )}
              {canGrant && (
                <Link
                  className="btn btn-blue"
                  href={`/admin/users/${encodeURIComponent(id)}/grant-credits`}
                >
                  {t('list.buttons.grant_credits')}
                </Link>
              )}
            </div>
          </section>
          <p className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <span>
              {t('detail.landing')}: {firsts.visit.path || t('detail.none')}
            </span>
            <span>
              {t('fields.utm_source')}:{' '}
              {firsts.visit.source || profile.utmSource || t('detail.none')}
            </span>
            <span>
              {t('detail.first_generation')}:{' '}
              {firsts.generatedAt
                ? generationLogTime(firsts.generatedAt)
                : t('detail.none')}
            </span>
            <span>
              {t('detail.first_payment')}:{' '}
              {firsts.paidAt
                ? generationLogTime(firsts.paidAt)
                : t('detail.none')}
            </span>
          </p>
          <section
            aria-label={t('detail.summary')}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[
              [t('fields.remaining_credits'), detail.balance],
              [t('detail.orders'), detail.orders],
              [
                t('detail.refunded_total'),
                detail.refunds
                  .map((row) => money(Number(row.amount), row.currency))
                  .join(' · ') || t('detail.none'),
              ],
              [
                t('detail.generations'),
                `${detail.generations.total} · ${t('detail.success')} ${detail.generations.success} / ${t('detail.failed')} ${detail.generations.failed}`,
              ],
              [
                t('detail.paid_total'),
                detail.payments
                  .map((row) => money(Number(row.amount), row.currency))
                  .join(' · ') || t('detail.none'),
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="bg-card min-w-0 rounded-xl border p-4"
              >
                <h2 className="text-muted-foreground text-sm">{label}</h2>
                <p className="mt-2 break-words font-semibold tabular-nums">
                  {value}
                </p>
              </div>
            ))}
          </section>
          <p className="text-muted-foreground text-sm">
            {t('detail.paid_note')}
          </p>
          <section className="space-y-3" aria-label={refundText('orders')}>
            <h2 className="display-sm">{refundText('orders')}</h2>
            <Link className="link-u" href="/admin/payments">
              {refundText('back')}
            </Link>
            {payments.map((payment) => (
              <article
                key={payment.orderNo}
                className="bg-card flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
              >
                <div className="min-w-0">
                  <p className="break-all">{payment.orderNo}</p>
                  <p>
                    {money(
                      payment.paymentAmount ?? payment.amount,
                      payment.paymentCurrency || payment.currency
                    )}{' '}
                    · {payment.paymentProvider} · {payment.status}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {generationLogTime(payment.createdAt)}
                  </p>
                  {payment.status === 'refunded' && (
                    <p>
                      {refundText('actual')}: {payment.refundCredits ?? '—'}
                    </p>
                  )}
                </div>
                {canRefund && payment.status === 'paid' && (
                  <RefundLink
                    orderNo={payment.orderNo}
                    provider={payment.paymentProvider}
                    label={refundText('button')}
                    manualLabel={refundText('manual_button', {
                      provider: payment.paymentProvider,
                    })}
                  />
                )}
              </article>
            ))}
            {!payments.length && <p>{refundText('none')}</p>}
          </section>
          <section className="space-y-3" aria-label={t('detail.timeline')}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="display-sm">{t('detail.timeline')}</h2>
              <Link
                className="btn btn-quiet"
                href={`?order=${direction === 'asc' ? 'desc' : 'asc'}`}
              >
                {t(direction === 'asc' ? 'detail.newest' : 'detail.oldest')}
              </Link>
            </div>
            <p className="text-muted-foreground text-sm">
              {t('detail.privacy')}
            </p>
            {profile.emailVerified && !firsts.hasVerification && (
              <p className="bg-muted rounded-lg p-3">
                {t('detail.verified_unknown')}
              </p>
            )}
            {activity.rows.map((event) => (
              <article
                key={event.key}
                className="bg-card min-w-0 rounded-xl border p-4"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        background:
                          event.color === 'green'
                            ? 'var(--mint-ink)'
                            : event.color === 'red'
                              ? 'var(--event-red)'
                              : event.color === 'amber'
                                ? 'var(--warn-ink)'
                                : 'var(--text-sub)',
                      }}
                    />
                    {t(
                      `detail.events.${event.kind === 'credit' ? (event.status === 'grant' ? 'credit_grant' : 'credit_consume') : event.kind}`
                    )}
                    {event.first && (
                      <span className="text-muted-foreground text-xs">
                        {t('detail.first_marker')}
                      </span>
                    )}
                  </h3>
                  <time
                    dateTime={event.at.toISOString()}
                    className="text-muted-foreground text-sm"
                  >
                    {generationLogTime(event.at)}
                  </time>
                </div>
                {(event.detail ||
                  event.kind === 'credit' ||
                  event.kind === 'credit_return') && (
                  <p className="text-muted-foreground mt-2 break-words text-sm">
                    {userActivityDescription(event, (key) =>
                      t(`detail.${key}`)
                    ) || '—'}
                  </p>
                )}
                {event.href && (
                  <Link
                    className="link-u mt-2 inline-block text-sm"
                    href={event.href}
                  >
                    {t('detail.open_record')}
                  </Link>
                )}
                {!event.detail && event.kind.startsWith('order_') && (
                  <p className="mt-2 break-all">
                    {t('detail.reference')}: {event.reference}
                  </p>
                )}
                {event.kind.startsWith('order_') && (
                  <p>
                    {t('detail.amount')}:{' '}
                    {money(Number(event.amount), event.currency!)}
                    {event.status && (
                      <>
                        {' '}
                        · {t('detail.status')}:{' '}
                        {[
                          'created',
                          'pending',
                          'paid',
                          'failed',
                          'refunded',
                          'canceled',
                        ].includes(event.status)
                          ? t(`detail.statuses.${event.status}`)
                          : t('detail.unknown')}
                      </>
                    )}
                  </p>
                )}
                {event.kind === 'task' && (
                  <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      [
                        log('tool'),
                        known(
                          event.scene?.replace('apparel-', ''),
                          ['ghost', 'flatlay', 'recolor', 'onmodel'],
                          'tools'
                        ),
                      ],
                      [
                        log('mode'),
                        known(event.mode, ['basic', 'standard'], 'modes'),
                      ],
                      [
                        log('status'),
                        known(
                          event.status,
                          [
                            'pending',
                            'processing',
                            'success',
                            'failed',
                            'canceled',
                          ],
                          'statuses'
                        ),
                      ],
                      [
                        log('reason'),
                        event.status === 'failed'
                          ? known(
                              event.reason || 'other',
                              [
                                'provider_error',
                                'timeout',
                                'invalid_image',
                                'moderation',
                                'postprocess',
                                'other',
                              ],
                              'reasons'
                            )
                          : '—',
                      ],
                      [t('detail.charged'), event.amount],
                      [
                        t('detail.returned'),
                        event.refunded === null
                          ? t('detail.unknown')
                          : event.refunded,
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-muted-foreground text-sm">
                          {label}
                        </dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {event.estimated && (
                  <p className="text-muted-foreground mt-2 text-sm">
                    {t('detail.estimated')}
                  </p>
                )}
              </article>
            ))}
            {!activity.rows.length && <p>{t('detail.empty')}</p>}
            <nav
              aria-label={t('detail.pagination')}
              className="flex flex-wrap gap-4"
            >
              {cursor && (
                <Link className="link-u" href={`?order=${direction}`}>
                  {t('detail.first')}
                </Link>
              )}
              {activity.next && (
                <Link
                  className="link-u"
                  href={`?order=${direction}&cursor=${encodeURIComponent(activity.next)}`}
                >
                  {t('detail.more')}
                </Link>
              )}
            </nav>
          </section>
        </div>
      </Main>
    </>
  );
}
