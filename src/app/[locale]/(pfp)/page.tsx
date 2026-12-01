import { getTranslations, setRequestLocale } from 'next-intl/server';

import { envConfigs } from '@/config';
import { languageAlternates, localizedUrl } from '@/shared/lib/seo';
import { locales } from '@/config/locale';
import { getHomeData } from '@/shared/pfp/data';
import { Home, homeJsonLd } from '@/shared/pfp/Home';
import { absUrl } from '@/shared/pfp/Inner';

// The home page is translated into every site locale.
const PAGE_LOCALES = locales;

// gallery reads published images from the database; refresh every 5 minutes
export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pfp' });
  const url = localizedUrl('/', locale);
  return {
    title: { absolute: `${t('meta_home_title')} | ${envConfigs.app_name}` },
    description: t('meta_home_description'),
    alternates: { canonical: url, languages: languageAlternates('/', PAGE_LOCALES) },
    openGraph: {
      title: t('meta_home_title'),
      description: t('meta_home_description'),
      url,
      siteName: envConfigs.app_name,
      type: 'website',
      images: [{ url: absUrl('/og.jpg'), width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image', title: t('meta_home_title'), description: t('meta_home_description'), images: [absUrl('/og.jpg')] },
  };
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pfp');
  const data = await getHomeData(locale);
  const jsonLd = homeJsonLd(t.raw('faq'), localizedUrl('/', locale), envConfigs.app_name);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <Home data={data} />
    </>
  );
}
