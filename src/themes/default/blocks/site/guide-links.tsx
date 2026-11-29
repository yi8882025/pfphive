import { getLocale, getTranslations } from 'next-intl/server';

import { guides } from '@/config/guides';
import { pagesSource } from '@/core/docs/source';
import { Link } from '@/core/i18n/navigation';

import { Arrow, Section } from './section';

/**
 * Published guides as cards, the ones named in `slugs` in that order (all
 * of them when none are named). Only links to available translations.
 */
export async function GuideLinks({
  slugs,
  tool,
  limit,
}: {
  slugs?: string[];
  tool?: 'ghost' | 'flatlay';
  limit?: number;
}) {
  const locale = await getLocale();
  const candidates = slugs
    ? slugs.flatMap((slug) => guides.filter((g) => g.slug === slug))
    : guides;
  const published = candidates
    .filter((g) => g.published && (!tool || g.tool === tool))
    .flatMap((g) => {
      const page = pagesSource.getPage(['guides', g.slug], locale);
      return page ? [{ ...g, title: page.data.title }] : [];
    })
    .slice(0, limit);
  if (published.length === 0) return null;
  const hub = await getTranslations('landing.hub.home');

  return (
    <Section className="pt-0 md:pt-0 lg:pt-0">
      <div className="border-text grid gap-8 border-t pt-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 className="display-sm">{hub('guides.title')}</h2>
          <Link href="/guides" className="link-u mt-4 inline-block">
            {hub('guides.all')}
          </Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-3 lg:col-span-8">
          {published.map((g) => (
            <li key={g.slug}>
              <Link
                href={`/guides/${g.slug}`}
                className="group lift border-line bg-card hover:border-line-strong flex h-full flex-col justify-between gap-6 rounded-2xl border p-5"
              >
                <span className="text-text font-semibold tracking-tight">
                  {g.title}
                </span>
                <Arrow />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
