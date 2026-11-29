import { getLocale } from 'next-intl/server';

import { PAGES as EN, pageHref } from './content';
import { PAGES as JA } from './locales/ja';
import { PAGES as KO } from './locales/ko';
import { PAGES as PT } from './locales/pt';
import { PAGES as ZH } from './locales/zh';
import { PAGES as ZH_TW } from './locales/zh-TW';
import type { SeoPage } from './seo-types';

/**
 * Gallery pages per locale. en uses the English keyword map; zh / zh-TW / ja / ko / pt have their own
 * maps written for local search habits (same ids where the intent matches,
 * so hreflang can pair them).
 */
const LOCAL: Record<string, SeoPage[]> = { zh: ZH, 'zh-TW': ZH_TW, ja: JA, ko: KO, pt: PT };

export const OWN_LOCALES = Object.keys(LOCAL);

export type Site = {
  locale: string;
  /** true when this locale has its own gallery copy (indexable, own canonical) */
  own: boolean;
  PAGES: SeoPage[];
  byId: Record<string, SeoPage>;
  categories: SeoPage[];
};

const cache: Record<string, Site> = {};

export function siteFor(locale: string): Site {
  const key = LOCAL[locale] ? locale : 'en';
  if (!cache[key]) {
    const PAGES = LOCAL[key] ?? EN;
    cache[key] = {
      locale: key,
      own: key !== 'en',
      PAGES,
      byId: Object.fromEntries(PAGES.map((p) => [p.id, p])),
      categories: PAGES.filter((p) => p.kind === 'category'),
    };
  }
  return { ...cache[key], locale };
}

export async function getSite(): Promise<Site> {
  return siteFor(await getLocale());
}

/** Every category id used by any locale (static params for /pfps/[slug]). */
export const ALL_CATEGORY_IDS = [...new Set([EN, ...Object.values(LOCAL)].flat().filter((p) => p.kind === 'category').map((p) => p.id))];

/** Locales whose gallery has this page (same id and kind), for hreflang. */
export function localesWithPage(p: SeoPage): string[] {
  return ['en', ...OWN_LOCALES].filter((l) => siteFor(l).byId[p.id]?.kind === p.kind);
}

export { pageHref };
