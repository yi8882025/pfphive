import { getTranslations } from 'next-intl/server';

import { Link, redirect } from '@/core/i18n/navigation';
import { PERMISSIONS, requirePermission } from '@/core/rbac/permission';
import { Header, Main } from '@/shared/blocks/dashboard';
import { ApimartBalanceCard } from '@/shared/blocks/dashboard/apimart-balance';
import { AnalyticsDashboard } from '@/shared/blocks/dashboard/analytics';
import { type AnalyticsParams } from '@/shared/lib/admin-analytics';
import { getAdminAnalytics } from '@/shared/models/admin-analytics';

export default async function AdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!['en', 'zh'].includes(locale))
    redirect({ href: '/admin', locale: 'en' });
  await requirePermission({
    code: PERMISSIONS.ANALYTICS_READ,
    redirectUrl: '/no-permission',
    locale,
  });
  const query = await searchParams;
  const filters: AnalyticsParams = Object.fromEntries(
    Object.entries(query).filter(([, value]) => typeof value === 'string')
  );
  for (const key of ['source', 'language'] as const) {
    const value = filters[key];
    if (value === 'all') delete filters[key];
    else if (value?.startsWith('value:')) filters[key] = value.slice(6);
  }
  const t = await getTranslations('admin.analytics');
  const data = await getAdminAnalytics(filters);
  return (
    <>
      <Header title={t('title')} />
      <Main>
        <ApimartBalanceCard />
        <AnalyticsDashboard data={data} filters={filters} locale={locale} />
        <Link href="/admin/users" className="link-u mt-6 self-start">
          {t('users')}
        </Link>
      </Main>
    </>
  );
}
