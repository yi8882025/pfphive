import { getTranslations } from 'next-intl/server';
import { PasswordReset } from '@/shared/blocks/sign/password-reset';
import { getPublicConfigs } from '@/shared/models/config';
import { ClientMessages } from '@/shared/blocks/common/client-messages';
export async function generateMetadata() {
  const t = await getTranslations('common.password_reset');
  return { title: t('reset'), robots: { index: false, follow: true } };
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const configs = await getPublicConfigs();
  const { token } = await searchParams;
  return (
    <ClientMessages namespaces={['common.password_reset']}>
      <PasswordReset
        enabled={configs.password_reset_enabled === 'true'}
        reset
        token={token}
      />
    </ClientMessages>
  );
}
