import { notFound } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { and, eq } from 'drizzle-orm';
import { credit } from '@/config/db/schema';
import { db } from '@/core/db';
import { Link } from '@/core/i18n/navigation';
import { PERMISSIONS, requirePermission } from '@/core/rbac';
import { Header, Main, MainHeader } from '@/shared/blocks/dashboard';
import { RefundForm } from '@/shared/blocks/payment/refund-form';
import { findOrderByOrderNo } from '@/shared/models/order';
import { getRemainingCredits } from '@/shared/models/credit';
import {
  automaticRefundProviders,
  refundOrder,
  RefundStateError,
} from '@/shared/models/refund';
import { RefundRejectedError } from '@/extensions/payment/types';
import { getPaymentService } from '@/shared/services/payment';

export default async function RefundPage({
  params,
}: {
  params: Promise<{ locale: string; orderNo: string }>;
}) {
  const { locale, orderNo } = await params;
  for (const code of [
    PERMISSIONS.PAYMENTS_READ,
    PERMISSIONS.PAYMENTS_REFUND,
    PERMISSIONS.CREDITS_READ,
  ])
    await requirePermission({
      code,
      locale,
      redirectUrl: '/admin/no-permission',
    });
  const row = await findOrderByOrderNo(orderNo);
  if (!row) notFound();
  const t = await getTranslations('admin.payments.refund');
  const manual = !automaticRefundProviders.includes(row.paymentProvider);
  const balance = await getRemainingCredits(row.userId);
  const grants = await db()
    .select({
      remaining: credit.remainingCredits,
      status: credit.status,
      expiresAt: credit.expiresAt,
    })
    .from(credit)
    .where(
      and(
        eq(credit.orderNo, orderNo),
        eq(credit.userId, row.userId),
        eq(credit.transactionType, 'grant')
      )
    );
  const reclaim = grants.reduce(
    (sum: number, grant: any) =>
      sum +
      (grant.status === 'active' &&
      (!grant.expiresAt || grant.expiresAt > new Date())
        ? Math.max(0, grant.remaining)
        : 0),
    0
  );
  // Resolve text before capturing action; next-intl functions cannot be serialized.
  const successTemplate = t('success', { credits: '__COUNT__' });
  const failureTemplate = t('failure', { reason: '__REASON__' });
  const uncertain = t('unknown');
  const inProgress = t('pending');
  const providerName = row.paymentProvider;
  const userId = row.userId;
  async function confirmRefund() {
    'use server';
    for (const code of [
      PERMISSIONS.PAYMENTS_READ,
      PERMISSIONS.PAYMENTS_REFUND,
      PERMISSIONS.CREDITS_READ,
    ])
      await requirePermission({ code });
    try {
      const provider = manual
        ? undefined
        : (await getPaymentService()).getProvider(providerName);
      const result = await refundOrder(orderNo, provider, manual);
      revalidatePath(`/${locale}/admin/payments`);
      revalidatePath(`/${locale}/admin/users/${userId}`);
      revalidatePath(
        `/${locale}/admin/payments/${encodeURIComponent(orderNo)}/refund`
      );
      return {
        done: true,
        message:
          result.status === 'refunded'
            ? successTemplate.replace('__COUNT__', String(result.refundCredits))
            : inProgress,
      };
    } catch (error) {
      if (error instanceof RefundRejectedError)
        return {
          done: false,
          message: failureTemplate.replace('__REASON__', error.message),
        };
      if (error instanceof RefundStateError)
        return { done: true, message: inProgress };
      return { done: true, message: uncertain };
    }
  }
  return (
    <>
      <Header
        crumbs={[
          { title: t('back'), url: '/admin/payments' },
          { title: t('title'), is_active: true },
        ]}
      />
      <Main>
        <MainHeader title={t('title')} />
        <section className="bg-card max-w-2xl space-y-5 rounded-xl border p-5">
          <p className="break-all font-semibold">
            {row.orderNo} · {row.paymentProvider}
          </p>
          <dl className="grid gap-4 sm:grid-cols-3">
            {[
              [
                t('amount'),
                `${((row.paymentAmount ?? row.amount) / 100).toFixed(2)} ${row.paymentCurrency || row.currency}`,
              ],
              [t('credits'), reclaim],
              [t('balance'), balance],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground text-sm">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p>{t('note')}</p>
          {manual && <p>{t('manual_note')}</p>}
          {row.status === 'paid' ? (
            <RefundForm
              action={confirmRefund}
              confirm={t(manual ? 'manual_confirm' : 'confirm')}
              pending={inProgress}
            />
          ) : (
            <p role="status">
              {row.status === 'refunded'
                ? successTemplate.replace(
                    '__COUNT__',
                    String(row.refundCredits ?? 0)
                  )
                : inProgress}
            </p>
          )}
          <Link className="link-u" href="/admin/payments">
            {t('back')}
          </Link>
        </section>
      </Main>
    </>
  );
}
