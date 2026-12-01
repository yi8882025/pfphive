import type { MetadataRoute } from 'next';

import { localeTags, locales } from '@/config/locale';
import { localizedUrl } from '@/shared/lib/seo';
import { pageHref } from '@/shared/pfp/content';
import { allImages, liveCount, liveCover, loadLive } from '@/shared/pfp/data';
import { absUrl, MIN_INDEX_IMAGES } from '@/shared/pfp/Inner';
import { localesWithPage, OWN_LOCALES, siteFor } from '@/shared/pfp/site';
import { TOOL_LOCALES } from '@/shared/pfp/tool-copy';

// Render per request: the Docker build has no database, so a build-time sitemap
// would list no gallery or image pages (every live count is 0 at build).
export const dynamic = 'force-dynamic';

/**
 * PFPHive sitemap: the home page in every locale, the English tool and legal
 * pages, and every gallery page (English + each locale's own keyword map)
 * that has enough published images to be indexed. Pages with the same id in
 * several locales are linked with hreflang alternates.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await loadLive();
  const now = new Date();
  const homeAlt: Record<string, string> = Object.fromEntries(locales.map((l) => [localeTags[l] || l, localizedUrl('/', l)]));
  homeAlt['x-default'] = localizedUrl('/', 'en');
  const homes: MetadataRoute.Sitemap = locales.map((l) => ({
    url: localizedUrl('/', l),
    lastModified: now,
    changeFrequency: 'daily',
    priority: l === 'en' ? 1 : 0.8,
    alternates: { languages: homeAlt },
  }));
  const fixed: MetadataRoute.Sitemap = [
    { url: absUrl('/pfps'), lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    ...OWN_LOCALES.map((l) => ({ url: localizedUrl('/pfps', l), lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...['/discord-pfp-maker', '/ai-pfp-generator'].flatMap((path) => {
      const languages: Record<string, string> = { 'x-default': localizedUrl(path, 'en') };
      for (const l of TOOL_LOCALES) languages[localeTags[l] || l] = localizedUrl(path, l);
      languages['zh-HK'] = localizedUrl(path, 'zh-TW');
      return TOOL_LOCALES.map((l) => ({ url: localizedUrl(path, l), lastModified: now, changeFrequency: 'monthly' as const, priority: l === 'en' ? 0.9 : 0.8, alternates: { languages } }));
    }),
    ...(['/pricing', '/about', '/terms-of-service', '/privacy-policy', '/refund-policy', '/dmca'] as const).flatMap((path) => {
      const languages: Record<string, string> = { 'x-default': localizedUrl(path, 'en') };
      for (const l of TOOL_LOCALES) languages[localeTags[l] || l] = localizedUrl(path, l);
      languages['zh-HK'] = localizedUrl(path, 'zh-TW');
      const pricing = path === '/pricing';
      return TOOL_LOCALES.map((l) => ({ url: localizedUrl(path, l), lastModified: now, changeFrequency: (pricing ? 'monthly' : 'yearly') as 'monthly' | 'yearly', priority: pricing ? 0.5 : 0.2, alternates: { languages } }));
    }),
  ];
  const gallery: MetadataRoute.Sitemap = ['en', ...OWN_LOCALES].flatMap((l) =>
    siteFor(l)
      .PAGES.filter((p) => p.tool === 'invisible' || liveCount(p.id) >= MIN_INDEX_IMAGES)
      .map((p) => {
        const href = pageHref(p);
        const langs = localesWithPage(p);
        const img = liveCover(p.id)?.src;
        return {
          url: localizedUrl(href, l),
          lastModified: now,
          changeFrequency: 'daily' as const,
          priority: p.kind === 'tag' ? 0.7 : 0.8,
          ...(img ? { images: [absUrl(img)] } : {}),
          ...(langs.length > 1 ? { alternates: { languages: Object.fromEntries(langs.map((x) => [localeTags[x] || x, localizedUrl(href, x)])) } } : {}),
        };
      })
  );
  // one page per published image, in English and every locale with its own copy
  const imgLocales = ['en', ...OWN_LOCALES];
  const images: MetadataRoute.Sitemap = (await allImages()).flatMap((im) => {
    const path = `/pfp/${im.slug}`;
    const languages = Object.fromEntries(imgLocales.map((x) => [localeTags[x] || x, localizedUrl(path, x)]));
    return imgLocales.map((l) => ({ url: localizedUrl(path, l), lastModified: now, changeFrequency: 'monthly' as const, priority: 0.5, images: [absUrl(im.src)], alternates: { languages } }));
  });
  return [...homes, ...fixed, ...gallery, ...images];
}
