import { ClientMessages } from '@/shared/blocks/common/client-messages';
import { ReactNode } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { envConfigs } from '@/config';
import { requireAdminAccess } from '@/core/rbac/permission';
import { DashboardLayout } from '@/shared/blocks/dashboard/layout';
import { getAllConfigs } from '@/shared/models/config';
import { Sidebar as SidebarType } from '@/shared/types/blocks/dashboard';

/**
 * Admin layout to manage datas
 */
export default async function AdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Check if user has admin access permission
  await requireAdminAccess({
    redirectUrl: `/no-permission`,
    locale: locale || '',
  });

  const t = await getTranslations('admin');

  const sidebar: SidebarType = t.raw('sidebar');

  const configs = await getAllConfigs();
  // an empty App Name saved in settings falls back to NEXT_PUBLIC_APP_NAME
  const appName = configs.app_name || envConfigs.app_name;
  sidebar.header!.brand!.title = appName;
  sidebar.header!.brand!.logo!.alt = appName;
  if (configs.app_description) {
    sidebar.header!.brand!.description = configs.app_description;
  }
  if (configs.app_logo) {
    sidebar.header!.brand!.logo!.src = configs.app_logo;
  }
  if (configs.version) {
    sidebar.header!.version = configs.version;
  }

  return (
    <ClientMessages namespaces={['admin.balance', 'common.uploader']}>
      <DashboardLayout sidebar={sidebar}>{children}</DashboardLayout>
    </ClientMessages>
  );
}
