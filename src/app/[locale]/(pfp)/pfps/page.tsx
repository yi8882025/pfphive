import { setRequestLocale } from 'next-intl/server';

import { pageHref } from '@/shared/pfp/content';
import { loadLive } from '@/shared/pfp/data';
import { HubView } from '@/shared/pfp/GalleryPage';
import { absUrl, brand, breadcrumbLd, JsonLd, pageMetadata } from '@/shared/pfp/Inner';
import { localizedUrl } from '@/shared/lib/seo';
import { siteFor } from '@/shared/pfp/site';
import { uiFor } from '@/shared/pfp/ui';

type Props = { params: Promise<{ locale: string }> };

const TITLE = 'PFP Categories – Browse Profile Pictures by Style';
const DESCRIPTION =
  'Browse every pfp category on PFPHive: anime, aesthetic, cute, dark, cat, matching and more. Free profile pictures sized for Discord, Instagram and TikTok.';

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const site = siteFor(locale);
  if (!site.own) return pageMetadata({ path: '/pfps', title: TITLE, description: DESCRIPTION, locale });
  const ui = uiFor(locale);
  const title = `${ui.hubTitle}${/^[\x00-\x7f]/.test(ui.hubAccent) ? ' ' : ''}${ui.hubAccent} | ${brand()}`;
  return { title: { absolute: title }, description: ui.hubLead, alternates: { canonical: localizedUrl('/pfps', locale) } };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await loadLive();
  const { PAGES } = siteFor(locale);
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        url: absUrl('/pfps'),
        name: TITLE,
        description: DESCRIPTION,
        hasPart: PAGES.map((p) => ({ '@type': 'CollectionPage', name: p.title, url: absUrl(pageHref(p)) })),
      },
      breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'PFPs' }], '/pfps'),
    ],
  };
  return (
    <>
      <JsonLd data={ld} />
      <HubView />
    </>
  );
}
