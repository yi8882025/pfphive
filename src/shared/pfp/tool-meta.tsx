import { localeTags } from '@/config/locale';
import { Link } from '@/core/i18n/navigation';
import { localizedUrl } from '@/shared/lib/seo';

import { pageById, pageHref } from './content';
import { absUrl, brand } from './Inner';
import { siteFor } from './site';
import { TOOL_LOCALES, toolLocale, type LinkKey, type Prose, type ToolPage } from './tool-copy';

/** Tool pages have their own copy in en / zh / zh-TW / ja / ko: own canonical + hreflang; other locales stay noindex. */
export function toolMetadata(path: string, c: Pick<ToolPage, 'title' | 'description'>, locale: string, image: string) {
  const own = (TOOL_LOCALES as string[]).includes(locale);
  const canonical = localizedUrl(path, own ? locale : 'en');
  const languages: Record<string, string> = {};
  for (const l of TOOL_LOCALES) {
    languages[localeTags[l] || l] = localizedUrl(path, l);
    if (l === 'zh-TW') languages['zh-HK'] = localizedUrl(path, l);
  }
  languages['x-default'] = localizedUrl(path, 'en');
  const full = `${c.title} | ${brand()}`;
  return {
    title: { absolute: full },
    description: c.description,
    alternates: { canonical, languages },
    ...(own ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      title: full,
      description: c.description,
      url: canonical,
      siteName: brand(),
      type: 'website',
      images: [{ url: absUrl(image), width: 1024, height: 1024 }],
    },
    twitter: { card: 'summary_large_image', title: full, description: c.description },
  };
}

/** Canonical URL of a tool page for structured data. */
export const toolUrl = (path: string, locale: string) => localizedUrl(path, toolLocale(locale) === locale ? locale : 'en');

export function toolBreadcrumbLd(c: Pick<ToolPage, 'home' | 'name'>, path: string, locale: string) {
  const l = toolLocale(locale) === locale ? locale : 'en';
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: c.home, item: localizedUrl('/', l) },
      { '@type': 'ListItem', position: 2, name: c.name, item: localizedUrl(path, l) },
    ],
  };
}

const GALLERY_ID = { anime: 'anime', aesthetic: 'aesthetic', invisible: 'invisible-pfp', banners: 'banners' } as const;

/** Prose with internal links; gallery links go to this locale's own page when it has one. */
export function ProseText({ prose, locale }: { prose: Prose; locale: string }) {
  const site = siteFor(locale);
  const href = (k: LinkKey): string => {
    if (k === 'maker') return '/discord-pfp-maker';
    if (k === 'gen') return '/ai-pfp-generator';
    if (k === 'pricing') return '/pricing';
    const id = GALLERY_ID[k];
    return pageHref(site.byId[id] ?? pageById[id]);
  };
  return (
    <p>
      {prose.map((s, i) => (typeof s === 'string' ? s : <Link key={i} href={href(s[1])}>{s[0]}</Link>))}
    </p>
  );
}
