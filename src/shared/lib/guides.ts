import { getTranslations } from 'next-intl/server';

import { guides } from '@/config/guides';
import { locales } from '@/config/locale';
import { pagesSource } from '@/core/docs/source';

/** Exact-language lookup: never substitute English for missing translations. */
export function guideLocales(slug: string) {
  return locales.filter((locale) =>
    pagesSource.getPage(['guides', slug], locale)
  );
}

/** Published, translated guides suitable for navigation and related links. */
export async function loadGuides(locale: string, tool?: 'ghost' | 'flatlay') {
  const t = await getTranslations({ locale, namespace: 'pages.guides.items' });
  return guides
    .filter((g) => g.published && (!tool || g.tool === tool))
    .filter((g) => pagesSource.getPage(['guides', g.slug], locale))
    .map((g) => ({
      ...g,
      title: t(`${g.slug}.title`),
      ctaTitle: t(`${g.slug}.ctaTitle`),
      ctaBody: t(`${g.slug}.ctaBody`),
    }));
}

/** Featured guides first, then the rest in config order: for short lists. */
export function menuGuides<T extends { featured?: boolean }>(
  list: T[],
  limit = 5
) {
  return [
    ...list.filter((g) => g.featured),
    ...list.filter((g) => !g.featured),
  ].slice(0, limit);
}
