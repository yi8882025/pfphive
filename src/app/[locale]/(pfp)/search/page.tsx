import { setRequestLocale } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { pageHref } from '@/shared/pfp/content';
import { allImages, liveCount, loadLive } from '@/shared/pfp/data';
import { Gallery, SearchForm } from '@/shared/pfp/client';
import { cardTitle, chipMatches } from '@/shared/pfp/words';
import { siteFor } from '@/shared/pfp/site';
import { uiFor } from '@/shared/pfp/ui';
import { Breadcrumbs, countLabel, brand, cover, galleryLabels } from '@/shared/pfp/Inner';
import { Pic } from '@/shared/pfp/Pic';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> };

// Search results are never indexed; the gallery pages are the indexable versions.
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return { title: { absolute: `${uiFor(locale).sTitle} | ${brand()}` }, robots: { index: false, follow: true } };
}

export default async function Page({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const q = ((await searchParams).q ?? '').trim().slice(0, 80);
  await loadLive();
  const { PAGES } = siteFor(locale);
  const ui = uiFor(locale);
  const words = q.toLowerCase().split(/[\s,，、]+/).filter((w) => w && !['pfp', 'pfps', 'for', 'the', 'a'].includes(w));
  const scored = PAGES.map((p) => {
    const hay = [p.keyword, ...p.secondary, p.anchor, ...p.chips.map((c) => c.name)].join(' ').toLowerCase();
    return { p, score: words.reduce((s, w) => s + (hay.includes(w) ? (p.keyword.includes(w) ? 2 : 1) : 0), 0) };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || liveCount(b.p.id) - liveCount(a.p.id));
  const results = scored.length ? scored.map((x) => x.p) : PAGES.filter((p) => p.kind === 'category');
  // images: every word must hit the card label, a tag, the alt text or a filter-chip meaning
  const imgs = words.length
    ? (await allImages()).filter((im) => {
        const hay = `${im.alt} ${im.tags.join(' ')} ${im.color ?? ''} ${cardTitle(im, locale)}`.toLowerCase();
        return words.every((w) => hay.includes(w) || chipMatches(im, w));
      })
    : [];
  const labels = await galleryLabels();
  return (
    <div className="ph-wrap">
      <Breadcrumbs trail={[{ name: ui.home, path: '/' }, { name: ui.sTitle }]} />
      <h1 className="ph-ih1 ph-sh1">
        {q ? (
          <>
            {ui.sFor} <span className="ph-gt">“{q}”</span>
          </>
        ) : (
          ui.sTitle
        )}
      </h1>
      <SearchForm key={q} defaultValue={q} className="ph-hs ph-sfull" placeholder={ui.sHint} label={ui.sTitle} />
      {q && !scored.length && !imgs.length && <p className="ph-ilead">{ui.sNone}</p>}
      {imgs.length > 0 && (
        <section className="ph-sec ph-simgs">
          <h2 className="ph-sres">
            {ui.sImgs} <small>{imgs.length}</small>
          </h2>
          <Gallery items={imgs.slice(0, 60)} labels={labels} banner={imgs[0]} variant="grid" />
        </section>
      )}
      <h2 className="ph-sres" style={{ marginTop: 30 }}>
        {ui.sCols} <small>{results.length}</small>
      </h2>
      <div className="ph-hubg" style={{ marginTop: 14, marginBottom: 60 }}>
        {results.map((p) => (
          <Link key={p.id} href={pageHref(p)} className="ph-bx">
            <Pic img={cover(p)} sizes="(max-width:960px) 50vw, 320px" decorative />
            <span className="ph-lb">
              <span>
                <h2 style={{ margin: 0, fontSize: 19 }}>{p.anchor}</h2>
                <small>{countLabel(p, ui)}</small>
              </span>
              <span className="ph-go" aria-hidden="true">
                →
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
