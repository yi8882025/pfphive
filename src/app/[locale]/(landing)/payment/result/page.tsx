import { getTranslations, setRequestLocale } from 'next-intl/server';

import { redirect } from '@/core/i18n/navigation';
import { ClientMessages } from '@/shared/blocks/common/client-messages';
import { Empty } from '@/shared/blocks/common/empty';
import { PaymentResult } from '@/shared/blocks/payment/payment-result';
import { getUserInfo } from '@/shared/models/user';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function PaymentResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ order_no?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { order_no } = await searchParams;
  const t = await getTranslations('common.payment_result');
  if (!order_no || !/^[A-Za-z0-9_-]{1,100}$/.test(order_no))
    return <Empty message={t('invalid_order')} />;
  const user = await getUserInfo();
  if (!user)
    return redirect({
      href: `/sign-in?callbackUrl=${encodeURIComponent(`/payment/result?order_no=${order_no}`)}`,
      locale,
    });
  return (
    <ClientMessages namespaces={['common.payment_result']}>
      <PaymentResult key={order_no} orderNo={order_no} />
    </ClientMessages>
  );
}
