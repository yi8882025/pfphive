import type { CSSProperties, ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';

import { envConfigs } from '@/config';
import { localeTags } from '@/config/locale';
import { Link } from '@/core/i18n/navigation';
import { localizedUrl } from '@/shared/lib/seo';

import type { GalleryLabels } from './client';
import { pageById, pageHref, PAGES } from './content';
import { artImage, liveCount, liveCover, type PfpImage, type PfpSet } from './data';
import { Pic } from './Pic';
import type { Faq, SeoPage } from './seo-types';
import { getSite, localesWithPage, siteFor } from './site';
import { getUi, uiFor, type Ui } from './ui';

/* ------------------------------------------------------------------ */
/* SEO helpers                                                         */
/* ------------------------------------------------------------------ */

export const brand = () => envConfigs.app_name || 'PFPHive';

/** Absolute URL for a path (inner gallery pages are English-only, so en is canonical). */
export const absUrl = (path: string) => (/^https?:\/\//.test(path) ? path : localizedUrl(path, 'en'));

/**
 * Metadata for an inner page. Gallery copy exists only in English for now, so
 * other locales render the same page as noindex,follow with an English canonical.
 */
export function pageMetadata(opts: { path: string; title: string; description: string; locale: string; image?: string }) {
  const url = absUrl(opts.path);
  const full = `${opts.title} | ${brand()}`;
  return {
    title: { absolute: full },
    description: opts.description,
    alternates: { canonical: url },
    ...(opts.locale !== 'en' ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: full,
      description: opts.description,
      url,
      siteName: brand(),
      type: 'website',
      ...(opts.image ? { images: [{ url: absUrl(opts.image), width: 1024, height: 1024 }] } : {}),
    },
    twitter: { card: 'summary_large_image', title: full, description: opts.description },
  };
}

/** Pages with fewer published images than this stay noindex (thin content). */
export const MIN_INDEX_IMAGES = 6;

/** Metadata for a gallery page (category / tag / banners) in any locale. */
export function galleryMetadata(p: SeoPage, locale: string) {
  const site = siteFor(locale);
  const path = pageHref(p);
  const own = site.own && site.byId[p.id] === p;
  const canonical = localizedUrl(path, own ? locale : 'en');
  const thin = liveCount(p.id) < MIN_INDEX_IMAGES;
  const languages: Record<string, string> = {};
  if (!thin) {
    for (const l of localesWithPage(p)) {
      languages[localeTags[l] || l] = localizedUrl(path, l);
      if (l === 'zh-TW') languages['zh-HK'] = localizedUrl(path, l);
    }
    if (languages.en) languages['x-default'] = languages.en;
  }
  const image = liveCover(p.id)?.src;
  const full = `${p.title} | ${brand()}`;
  return {
    title: { absolute: full },
    description: p.description,
    alternates: { canonical, ...(Object.keys(languages).length > 1 ? { languages } : {}) },
    ...((locale !== 'en' && !own) || thin ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: full,
      description: p.description,
      url: canonical,
      siteName: brand(),
      type: 'website',
      ...(image ? { images: [{ url: absUrl(image), width: 1024, height: 1024 }] } : {}),
    },
    twitter: { card: 'summary_large_image', title: full, description: p.description },
  };
}

export type Crumb = { name: string; path?: string };

export function crumbsFor(p: SeoPage, ui: Ui = uiFor('en'), byId: Record<string, SeoPage> = pageById): Crumb[] {
  if (p.kind === 'banners') return [{ name: ui.home, path: '/' }, { name: p.anchor }];
  const trail: Crumb[] = [
    { name: ui.home, path: '/' },
    { name: ui.pfps, path: '/pfps' },
  ];
  const parent = p.parent ? byId[p.parent] : undefined;
  if (parent) trail.push({ name: parent.anchor, path: pageHref(parent) });
  trail.push({ name: p.anchor });
  return trail;
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export function breadcrumbLd(trail: Crumb[], selfPath: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absUrl(c.path ?? selfPath),
    })),
  };
}

export function faqLd(faq: Faq[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

export function collectionLd(opts: { path: string; name: string; description: string; images: PfpImage[] }) {
  return {
    '@type': 'CollectionPage',
    '@id': absUrl(opts.path),
    url: absUrl(opts.path),
    name: opts.name,
    description: opts.description,
    isPartOf: { '@type': 'WebSite', name: brand(), url: absUrl('/') },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: opts.images.length,
      itemListElement: opts.images.slice(0, 12).map((img, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: { '@type': 'ImageObject', contentUrl: absUrl(img.src), name: img.alt, width: img.width, height: img.height },
      })),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Contextual links inside the intro copy                              */
/* ------------------------------------------------------------------ */

/**
 * Links the first natural mention of a related page's keyword (or anchor) in the
 * intro to that page — at most `max` links, one per target, never to itself.
 */
export function linkifyIntro(p: SeoPage, max = 3, byId: Record<string, SeoPage> = pageById): ReactNode[] {
  const targets = [...new Set([...(p.parent ? [p.parent] : []), ...p.related])]
    .map((id) => byId[id])
    .filter((x): x is SeoPage => !!x && x.id !== p.id);
  type Hit = { para: number; start: number; end: number; page: SeoPage };
  const hits: Hit[] = [];
  for (const target of targets) {
    if (hits.length >= max) break;
    const phrases = [target.keyword, target.keyword.replace(/ pfp$/, ' pfps'), target.anchor.toLowerCase()];
    let found: Hit | undefined;
    for (const phrase of phrases) {
      const esc = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // CJK text has no word boundaries
      const re = new RegExp(/^[\x00-\x7f]+$/.test(phrase) ? `\\b${esc}\\b` : esc, 'i');
      for (let i = 0; i < p.intro.length && !found; i++) {
        const m = re.exec(p.intro[i]);
        if (!m) continue;
        const start = m.index;
        const end = start + m[0].length;
        const overlaps = hits.some((h) => h.para === i && start < h.end && end > h.start);
        // never link the page's own keyword phrase
        const self = p.intro[i].toLowerCase().slice(Math.max(0, start - 20), end + 20).includes(p.keyword);
        if (!overlaps && !self) found = { para: i, start, end, page: target };
      }
      if (found) break;
    }
    if (found) hits.push(found);
  }
  return p.intro.map((text, i) => {
    const mine = hits.filter((h) => h.para === i).sort((a, b) => a.start - b.start);
    const out: ReactNode[] = [];
    let pos = 0;
    mine.forEach((h, k) => {
      out.push(text.slice(pos, h.start));
      out.push(
        <Link key={k} href={pageHref(h.page)}>
          {text.slice(h.start, h.end)}
        </Link>
      );
      pos = h.end;
    });
    out.push(text.slice(pos));
    return <p key={i}>{out}</p>;
  });
}

/* ------------------------------------------------------------------ */
/* Shared UI blocks                                                    */
/* ------------------------------------------------------------------ */

export async function galleryLabels(): Promise<GalleryLabels> {
  const [t, ui] = await Promise.all([getTranslations('pfp'), getUi()]);
  return {
    loadMore: ui.loadMore,
    view: ui.dView,
    fav: ui.fav,
    faved: ui.faved,
    realSizes: ui.sizeNames.map((n, i) => [n, [56, 40, 32, 20][i]] as [string, number]),
    sizes: t('sizes'),
    get: t('get'),
    close: t('lb_close'),
    how: t('lb_how'),
    size: t('lb_size'),
    download: t('lb_download'),
    set: t('lb_set'),
    similar: t('lb_similar'),
    yourName: t('your_name'),
    all: t('all'),
    sizeOptions: [
      [t('size_discord'), t('size_avatar')],
      [t('size_instagram'), t('size_profile')],
      [t('size_tiktok'), t('size_profile')],
      [t('size_steam'), t('size_avatar')],
      [t('size_square'), '512px'],
      [t('size_original'), '1024px'],
    ],
  };
}

export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav className="ph-crumb" aria-label="Breadcrumb">
      <ol>
        {trail.map((c, i) => (
          <li key={i}>{c.path && i < trail.length - 1 ? <Link href={c.path}>{c.name}</Link> : <span aria-current="page">{c.name}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}

export function H1({ p, className = 'ph-ih1' }: { p: SeoPage; className?: string }) {
  return (
    <h1 className={className}>
      {p.h1}
      {/[ -]$/.test(p.h1) ? ' ' : ''}
      <span className="ph-gt">{p.h1Accent}</span>
    </h1>
  );
}

export const cover = (p: SeoPage, k = 0) => liveCover(p.id, k) ?? artImage(p.art, p.tint, p.anchor);

/** Category hex collage for the hero (decorative, links are in the content). */
export function HexCollage({ images, badge }: { images: PfpImage[]; badge: ReactNode }) {
  const rows = [3, 4, 3];
  let k = 0;
  return (
    <div className="ph-chex" aria-hidden="true">
      {rows.map((n, r) => (
        <div className="ph-comb-row" key={r}>
          {Array.from({ length: n }, (_, c) => {
            const img = images[k % images.length];
            const i = k++;
            const center = r === 1 && c === 1;
            const style = { animationDelay: `${-(i % 5) * 1.1}s`, ...(center ? { transform: 'scale(1.18)', zIndex: 2 } : {}) } as CSSProperties;
            return (
              <span key={i} className={`ph-cell${center ? ' hl' : ''}${!center && i % 4 === 1 ? ' dim' : ''}`} style={style}>
                <Pic img={img} sizes="120px" decorative priority={center} />
              </span>
            );
          })}
        </div>
      ))}
      <div className="ph-badge">{badge}</div>
    </div>
  );
}

/** Chips that point at another indexable page (rendered as real links). */
export async function LinkedChips({ p }: { p: SeoPage }) {
  const { byId } = await getSite();
  return (
    <>
      {p.chips
        .filter((c) => c.link && byId[c.link] && c.link !== p.id)
        .map((c) => (
          <Link key={c.name} href={pageHref(byId[c.link!])} className="ph-chip" title={byId[c.link!].anchor}>
            {c.name} {liveCount(c.link!) > 0 && <small>{liveCount(c.link!)}</small>}
          </Link>
        ))}
    </>
  );
}

/** In-gallery filter chips (no fake counts: the count is left out). */
export const plainChips = (p: SeoPage) => p.chips.filter((c) => !c.link).map(({ name }) => ({ name, count: 0 }));

/** Gallery inserts: matching pair card, full-set card, generator card (v3). */
export function gridInserts(p: SeoPage, sets: PfpSet[], samples: PfpImage[], ui: Ui = uiFor('en'), byId: Record<string, SeoPage> = pageById) {
  const matchTarget = byId[p.id === 'matching' ? 'matching-anime-pfp' : 'matching'];
  const pairs = matchTarget ? (liveCount(matchTarget.id) ? [liveCover(matchTarget.id, 0), liveCover(matchTarget.id, 1)] : []) : [];
  const set = sets.find((x) => !samples.slice(0, 12).some((im) => im.id === x.pfp.id)) ?? sets[0];
  const out: Array<{ at: number; node: ReactNode }> = [];
  if (matchTarget && pairs[0] && pairs[1])
    out.push({
      at: 5,
      node: (
        <Link href={pageHref(matchTarget)} className="ph-wide2 ph-pairc">
          <span className="ph-pp" aria-hidden="true">
            <span>
              <Pic img={pairs[0]!} sizes="92px" decorative />
            </span>
            <span>
              <Pic img={pairs[1]!} sizes="92px" decorative />
            </span>
          </span>
          <span className="ph-tx">
            <span className="ph-lab">{ui.matchingLab}</span>
            <b>{matchTarget.anchor}</b>
            <small>{ui.pairsFor}</small>
          </span>
        </Link>
      ),
    });
  if (set)
    out.push({
      at: 12,
      node: (
        <Link href={byId.banners ? '/banners' : '/pfps'} className="ph-wide2 ph-setc">
          <span className="ph-bnr">
            <Pic img={set.banner} sizes="420px" decorative />
          </span>
          <span className="ph-sa">
            <span className="ph-av">
              <Pic img={set.pfp} sizes="76px" decorative />
              <span className="ph-dot" />
            </span>
            <span>
              <span className="ph-lab">{ui.fullSet}</span>
              <b>{set.name}</b>
              <small>{ui.setParts}</small>
            </span>
          </span>
          <span className="ph-btn sm pri ph-gs">{ui.getSet}</span>
        </Link>
      ),
    });
  out.push({
      at: 18,
      node: (
        <div className="ph-wide2 ph-genc">
          <b>{ui.notQuite}</b>
          <p>{ui.notQuiteText}</p>
          <span className="ph-gr">
            {samples.slice(6, 9).map((s) => (
              <span key={s.id} className="ph-mini">
                <Pic img={s} sizes="44px" decorative />
              </span>
            ))}
            <Link href={`/ai-pfp-generator?prompt=${encodeURIComponent(p.keyword)}`} className="ph-btn sm pri" style={{ marginLeft: 8 }}>
              {ui.tryFree}
            </Link>
          </span>
        </div>
      ),
    });
  return out;
}

/** "Keep exploring": related pages as visual cards with keyword anchors. */
export async function RelatedGrid({ ids, title, accent, lead }: { ids: string[]; title?: string; accent?: string; lead?: string }) {
  const [{ byId }, ui] = await Promise.all([getSite(), getUi()]);
  title ??= ui.keep;
  accent ??= ui.exploring;
  lead ??= ui.keepLead;
  const pages = ids.map((id) => byId[id]).filter(Boolean).slice(0, 4);
  if (!pages.length) return null;
  return (
    <section className="ph-sec" aria-labelledby="ph-rel">
      <div className="ph-sh">
        <div>
          <h2 id="ph-rel">
            {title} <span className="ph-gt">{accent}</span>
          </h2>
          <p>{lead}</p>
        </div>
        <Link href="/pfps" className="ph-l">
          {ui.allCats}
        </Link>
      </div>
      <div className="ph-relg">
        {pages.map((rp) => (
          <Link key={rp.id} href={pageHref(rp)} className="ph-bx">
            {rp.id.startsWith('matching') ? (
              <span className="ph-pair" aria-hidden="true">
                <span>
                  <Pic img={cover(rp)} sizes="84px" decorative />
                </span>
                <span>
                  <Pic img={cover(rp, 1)} sizes="84px" decorative />
                </span>
              </span>
            ) : (
              <Pic img={cover(rp)} sizes="(max-width:960px) 50vw, 320px" decorative />
            )}
            <span className="ph-lb">
              <span>
                <h3>{rp.anchor}</h3>
                <small>{countLabel(rp, ui)}</small>
              </span>
              <span className="ph-go" aria-hidden="true">
                →
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** About + guide (left) and "more like this" link list (right). */
export async function GuideSection({ p, accents }: { p: SeoPage; accents: string[] }) {
  const [{ byId, own }, ui] = await Promise.all([getSite(), getUi()]);
  const more = accents.map((id) => byId[id]).filter(Boolean);
  const COLORS = ['#ef4444', '#b16cff', '#5ee7ff', '#ff5fc8', '#22c55e', '#ffb36b'];
  return (
    <section className="ph-sec ph-guide" aria-labelledby="ph-about">
      <div className="ph-gart">
        <span className="ph-kick" style={{ paddingLeft: 14 }}>
          {ui.guide}
        </span>
        <h2 id="ph-about">
          {own ? (
            ui.aboutFirst ? (
              <>
                {ui.about}
                <span className="ph-gt">{p.anchor}</span>
              </>
            ) : (
              <>
                <span className="ph-gt">{p.anchor}</span>
                {ui.about}
              </>
            )
          ) : (
            <>
              About <span className="ph-gt">{p.keyword.replace(/ pfp$/, ' pfps')}</span>
            </>
          )}
        </h2>
        <div className="ph-prose">{linkifyIntro(p, 3, byId)}</div>
        <h3>{p.guide.heading}</h3>
        <div className="ph-gcols">
          {p.guide.items.map((g, i) => (
            <div key={g.title}>
              <h4>
                {['①', '②', '③'][i]} {g.title}
              </h4>
              <p>{g.text}</p>
            </div>
          ))}
        </div>
      </div>
      {more.length > 0 && (
        <nav className="ph-accs" aria-labelledby="ph-more">
          <h2 id="ph-more">{ui.moreLike}</h2>
          <p>{ui.relatedOn}</p>
          {more.map((m, i) => (
            <Link key={m.id} href={pageHref(m)} className="ph-acc" style={{ '--c': COLORS[i % COLORS.length] } as CSSProperties}>
              <span className="ph-am" aria-hidden="true">
                {[0, 1, 2].map((k) => (
                  <span key={k}>
                    <Pic img={cover(m, k)} sizes="38px" decorative />
                  </span>
                ))}
              </span>
              <span>
                <b>{m.anchor}</b>
                <small>{countLabel(m, ui)}</small>
              </span>
              <span className="ph-arr" aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </nav>
      )}
    </section>
  );
}

export function FaqSection({ faq, label, word = 'FAQ' }: { faq: Faq[]; label: string; word?: string }) {
  return (
    <section className="ph-sec ph-faq2" aria-labelledby="ph-faq">
      <h2 id="ph-faq">
        {label} <span className="ph-gt">{word}</span>
      </h2>
      {faq.map((f, i) => (
        <details key={f.q} open={i === 0}>
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </section>
  );
}

export const allCategories = () => PAGES.filter((p) => p.kind === 'category');
export const allTags = () => PAGES.filter((p) => p.kind === 'tag');
export const countLabel = (p: SeoPage, ui: Ui = uiFor('en')) => (p.kind === 'banners' ? ui.nBanners(liveCount(p.id)) : p.tool === 'invisible' ? 'free transparent PNG' : ui.nPfps(liveCount(p.id)));
export const fmt = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));
