import { getTranslations } from 'next-intl/server';

import { envConfigs } from '@/config';
import { defaultLocale } from '@/config/locale';
import { redirect } from '@/core/i18n/navigation';
import { canAccessAdmin } from '@/core/rbac/permission';
import { SignIn } from '@/shared/blocks/sign/sign-in';
import { getPublicConfigs } from '@/shared/models/config';
import { getSignUser } from '@/shared/models/user';

function safeInternalPath(raw?: string) {
  if (!raw) return '/';
  if (
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    /[\\\u0000-\u001f]/.test(raw)
  )
    return '/';
  return raw;
}

function stripLocalePrefix(path: string, locale: string) {
  if (!path?.startsWith('/')) return '/';
  if (locale === defaultLocale) return path;
  if (path === `/${locale}`) return '/';
  if (path.startsWith(`/${locale}/`))
    return path.slice(locale.length + 1) || '/';
  return path;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  const t = await getTranslations('common');

  return {
    title: `${t('sign.sign_in_title')}`,
    // account pages have no search value: keep them out of the index but
    // let crawlers follow their links
    robots: { index: false, follow: true },
    alternates: {
      canonical:
        locale !== defaultLocale
          ? `${envConfigs.app_url}/${locale}/sign-in`
          : `${envConfigs.app_url}/sign-in`,
    },
  };
}

export default async function SignInPage({
  searchParams,
  params,
}: {
  searchParams: Promise<{
    callbackUrl?: string;
    email?: string;
    verified?: string;
  }>;
  params: Promise<{ locale: string }>;
}) {
  const { callbackUrl, email } = await searchParams;
  const { locale } = await params;

  const target = stripLocalePrefix(safeInternalPath(callbackUrl), locale);
  const adminPassword = target === '/admin' || target.startsWith('/admin/');

  // Permit an ordinary signed-in user to switch to their administrator account.
  const sessionUser = await getSignUser();
  if (
    sessionUser &&
    (!adminPassword || (await canAccessAdmin(sessionUser.id)))
  ) {
    redirect({ href: target || '/', locale });
  }

  // SECURITY: must use getPublicConfigs() here — `configs` is passed to a
  // client component and would otherwise serialize all DB-stored secrets
  // (provider API keys, client secrets, etc.) into the page HTML/RSC payload.
  const configs = await getPublicConfigs();

  return (
    <SignIn
      configs={configs}
      callbackUrl={target}
      adminPassword={adminPassword}
      defaultEmail={email || ''}
    />
  );
}
