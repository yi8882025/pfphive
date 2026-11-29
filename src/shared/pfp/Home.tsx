import type { CSSProperties } from 'react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';

import { Gallery, Reveal, SearchForm, SortTabs, type GalleryLabels } from './client';
import type { Creator, HomeData, PfpCategory } from './data';
import { Pic } from './Pic';
import { pageHref } from './content';
import type { SeoPage } from './seo-types';
import { routes } from './Shell';
import { getSite } from './site';
import { uiFor } from './ui';

const COMB_ROWS = [3, 4, 5, 4, 3];
const EMPTY_CELLS = new Set([2, 13]);
// every honeycomb cell links to a real indexable page from the keyword map
const COMB_LINKS = ['anime', 'aesthetic', '', 'dark-anime-pfp', 'cute', 'purple-anime-pfp', 'cat', 'moody-anime-pfp', 'girl', 'boy', 'pink-anime-pfp', 'cool', 'aesthetic-anime-pfp', '', 'sad', 'black-anime-pfp', 'cute-cat-pfp', 'matching', 'anime-dp'];

function Honeycomb({ data, byId, pages }: { data: HomeData; byId: Record<string, SeoPage>; pages: SeoPage[] }) {
  let i = 0;
  return (
    <>
      {COMB_ROWS.map((n, r) => (
        <div className="ph-comb-row" key={r}>
          {Array.from({ length: n }, (_, c) => {
            const k = i++;
            const img = data.honeycomb[k];
            const center = r === 2 && c === 2;
            const cls = ['ph-cell', EMPTY_CELLS.has(k) && 'empty', !center && k % 4 === 1 && 'dim', center && 'big']
              .filter(Boolean)
              .join(' ');
            const style = { animationDelay: `${-(k % 5) * 1.1}s` } as CSSProperties;
            if (EMPTY_CELLS.has(k) || !img) return <span key={k} className={cls} style={style} aria-hidden="true" />;
            return (
              <Link key={k} href={pageHref(byId[COMB_LINKS[k]] ?? pages[k % pages.length])} className={cls} style={style} tabIndex={-1} aria-hidden="true">
                <Pic img={img} sizes="150px" decorative priority={center} />
              </Link>
            );
          })}
        </div>
      ))}
    </>
  );
}

function CreatorPill({ c }: { c: Creator }) {
  return (
    <div className="ph-mi">
      <div className="ph-c">
        <span>
          <Pic img={c.image} sizes="46px" decorative />
        </span>
        <span className={`ph-st ${c.status}`} />
      </div>
      <div>
        <b>{c.name}</b>
        <small>
          {c.tag}
          {c.downloads ? ` · ${c.downloads} ⬇` : ''}
        </small>
      </div>
    </div>
  );
}

function BentoBox({ cat, className = '', label }: { cat: PfpCategory; className?: string; label: string }) {
  return (
    <Link href={routes.category(cat.slug)} className={`ph-bx ${className}`}>
      <Pic img={cat.cover} sizes={className.includes('big') ? '(max-width:960px) 100vw, 640px' : '320px'} decorative />
      <span className="ph-lb">
        <span>
          <h3>{cat.name}</h3>
          <small>{label}</small>
        </span>
        <span className="ph-go" aria-hidden="true">
          →
        </span>
      </span>
    </Link>
  );
}

export async function Home({ data }: { data: HomeData }) {
  const t = await getTranslations('pfp');
  const site = await getSite();
  const faq = t.raw('faq') as Array<{ q: string; a: string }>;
  const labels: GalleryLabels = {
    loadMore: uiFor(site.locale).loadMore,
    view: uiFor(site.locale).dView,
    fav: uiFor(site.locale).fav,
    realSizes: uiFor(site.locale).sizeNames.map((n, i) => [n, [56, 40, 32, 20][i]] as [string, number]),
    faved: uiFor(site.locale).faved,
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
  const [first, second, ...restCats] = data.categories;
  const pairCat = restCats.find((c) => c.slug === 'matching');
  const smallCats = restCats.filter((c) => c !== pairCat).slice(0, data.hasBanners ? 4 : 5);
  const fallbackImg = data.trending[0] ?? data.honeycomb[0];
  const featured = data.sets[0] ?? (fallbackImg ? { id: fallbackImg.id, slug: fallbackImg.slug, name: fallbackImg.title ?? '', palette: [fallbackImg.mainColor], pfp: fallbackImg, banner: fallbackImg } : undefined);
  const setsHref = data.hasBanners ? routes.banners : routes.pfps;
  const half = Math.ceil(data.creators.length / 2);
  const rowA = data.creators.slice(0, half);
  const rowB = data.creators.slice(half);
  const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

  return (
    <Reveal>
      <section className="ph-hero">
        <div className="ph-orb ph-o1" />
        <div className="ph-orb ph-o2" />
        <div className="ph-orb ph-o3" />
        <div className="ph-gridbg" />
        <div className="ph-wrap ph-hgrid">
          <div>
            <span className="ph-kick">
              <span className="ph-avs" aria-hidden="true">
                {data.trending.slice(0, 4).map((img) => (
                  <span key={img.id}>
                    <Pic img={img} sizes="24px" decorative />
                  </span>
                ))}
              </span>
              <span>{t.rich('kicker', { count: data.stats.pfps.toLocaleString('en-US'), b: (c) => <b>{c}</b> })}</span>
            </span>
            <h1>
              {t('hero_title_1')}
              <br />
              <span className="ph-gt ph-nowrap">{t('hero_title_2')}</span>
            </h1>
            <p className="ph-lead">{t('hero_lead')}</p>
            <SearchForm className="ph-bs" placeholder={t('search_placeholder')} label={t('search')} button={t('search')} />
            <div className="ph-qt">
              {t('popular')}
              {data.quickTags.map((q) => (
                <Link key={q.slug} href={q.slug === 'invisible' ? routes.invisible : routes.category(q.slug)}>
                  {q.name}
                </Link>
              ))}
            </div>
            <div className="ph-stats">
              <div>
                <b className="ph-gt">{fmt(data.stats.pfps)}</b>
                <small>{t('stat_pfps')}</small>
              </div>
              <div>
                <b>{data.stats.banners}</b>
                <small>{t('stat_banners')}</small>
              </div>
              <div>
                <b>{data.stats.sets}</b>
                <small>{t('stat_sets')}</small>
              </div>
            </div>
          </div>
          <div className="ph-comb">
            <Link href={data.featuredTag.href} className="ph-tagf">
              <i />
              <span>{t.rich('featured_tag', { name: data.featuredTag.name, count: data.featuredTag.count, b: (c) => <b>{c}</b> })}</span>
            </Link>
            <Honeycomb data={data} byId={site.byId} pages={site.categories} />
            {featured && (
            <div className="ph-pop">
              <div className="ph-bn">
                <Pic img={featured.banner} sizes="230px" decorative />
              </div>
              <div className="ph-r">
                <div className="ph-a">
                  <span>
                    <Pic img={featured.pfp} sizes="62px" decorative />
                  </span>
                  <i className="ph-dot" />
                </div>
                <div>
                  <b>{featured.name}</b>
                  <small>{t('card_online', { id: String(featured.id).padStart(3, '0') })}</small>
                </div>
              </div>
              <div className="ph-dl">
                <Link href={setsHref}>{t('card_preview')}</Link>
                <Link href={setsHref}>⬇ {t('card_get_set')}</Link>
              </div>
            </div>
            )}
          </div>
        </div>
      </section>

      <div className="ph-mq" aria-hidden="true">
        <div className="ph-tr">
          {[...rowA, ...rowA].map((c, i) => (
            <CreatorPill key={i} c={c} />
          ))}
        </div>
        <div className="ph-tr rev">
          {[...rowB, ...rowB].map((c, i) => (
            <CreatorPill key={i} c={c} />
          ))}
        </div>
      </div>

      <div className="ph-wrap">
        <section className="ph-sec ph-rvl" aria-labelledby="trending">
          <div className="ph-sh">
            <div>
              <h2 id="trending">
                {t('trending_title_1')} <span className="ph-gt">{t('trending_title_2')}</span>
              </h2>
              <p>{t('trending_lead')}</p>
            </div>
            <SortTabs options={[t('sort_trending'), t('sort_downloads'), t('sort_new')]} />
          </div>
          <Gallery items={data.trending} labels={labels} banner={featured?.banner ?? data.trending[0]} feature />
          <div className="ph-more">
            <Link href={routes.pfps} className="ph-btn">
              {t('load_more')} ↓
            </Link>
          </div>
        </section>

        <section className="ph-sec ph-rvl" aria-labelledby="vibes">
          <div className="ph-sh">
            <div>
              <h2 id="vibes">{t('vibe_title')}</h2>
              <p>{t('vibe_lead')}</p>
            </div>
            <Link href={routes.pfps} className="ph-l">
              {t('all_categories')} →
            </Link>
          </div>
          <div className="ph-bento">
            {first && <BentoBox cat={first} className="big" label={t('n_pfps', { count: first.count })} />}
            {second && <BentoBox cat={second} className="tall" label={t('n_pfps', { count: second.count })} />}
            {pairCat && (
              <Link href={routes.category(pairCat.slug)} className="ph-bx">
                <span className="ph-pair" aria-hidden="true">
                  <span>
                    <Pic img={pairCat.cover} sizes="100px" decorative />
                  </span>
                  <span className="ph-hrt">♥</span>
                  <span>
                    <Pic img={data.honeycomb[3] ?? pairCat.cover} sizes="100px" decorative />
                  </span>
                </span>
                <span className="ph-lb">
                  <span>
                    <h3>{pairCat.name}</h3>
                    <small>{pairCat.count ? t('n_pairs', { count: Math.max(1, Math.floor(pairCat.count / 2)) }) : '—'}</small>
                  </span>
                  <span className="ph-go" aria-hidden="true">
                    →
                  </span>
                </span>
              </Link>
            )}
            {smallCats.map((c) => (
              <BentoBox key={c.slug} cat={c} label={t('n_pfps', { count: c.count })} />
            ))}
            {data.hasBanners && featured && (
              <Link href={routes.banners} className="ph-bx">
                <Pic img={featured.banner} sizes="320px" decorative />
                <span className="ph-lb">
                  <span>
                    <h3>{t('banners')}</h3>
                    <small>{t('n_banners', { count: data.stats.banners })}</small>
                  </span>
                  <span className="ph-go" aria-hidden="true">
                    →
                  </span>
                </span>
              </Link>
            )}
          </div>
        </section>

        {data.sets.length > 0 && (
        <section className="ph-sec ph-rvl" aria-labelledby="sets">
          <div className="ph-sh">
            <div>
              <h2 id="sets">
                {t('sets_title_1')} <span className="ph-gt">{t('sets_title_2')}</span>
              </h2>
              <p>{t('sets_lead')}</p>
            </div>
            <Link href={setsHref} className="ph-l">
              {t('all_banners')} →
            </Link>
          </div>
          <div className="ph-sets">
            {data.sets.map((s) => (
              <article key={s.id} className="ph-set">
                <div className="ph-bn">
                  <Pic img={s.banner} sizes="(max-width:960px) 100vw, 420px" />
                </div>
                <div className="ph-bd">
                  <div className="ph-rw">
                    <div className="ph-av">
                      <span>
                        <Pic img={s.pfp} sizes="84px" />
                      </span>
                      <i className="ph-dot" />
                    </div>
                    <div className="ph-ic">
                      <Pic img={s.pfp} sizes="44px" decorative />
                    </div>
                  </div>
                  <b>{s.name}</b>
                  <small>{t('set_parts')}</small>
                  <div className="ph-ft">
                    <div className="ph-pal" aria-hidden="true">
                      {s.palette.map((c, ci) => (
                        <i key={ci} style={{ background: c }} />
                      ))}
                    </div>
                    <a href={s.banner.src} download={`${s.slug}-banner.webp`} className="ph-btn sm pri">
                      ⬇ {t('card_get_set')}
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
        )}

        <section className="ph-sec ph-rvl">
          <div className="ph-mcta">
            <div>
              <span className="ph-pill">{t('maker_pill')}</span>
              <h2>
                {t('maker_title_1')} <span className="ph-gt">{t('maker_title_2')}</span>
              </h2>
              <p>{t('maker_lead')}</p>
              <div className="ph-row">
                <Link href={routes.maker} className="ph-btn pri">
                  {t('maker_open')}
                </Link>
                <Link href={routes.ai} className="ph-btn">
                  {t('maker_ai')} <span className="ph-beta">{t('beta')}</span>
                </Link>
              </div>
            </div>
            <div className="ph-spin" aria-hidden="true">
              <div className="ph-rg b" />
              <div className="ph-rg" />
              <div className="ph-sp">
                {featured && <Pic img={featured.pfp} sizes="280px" decorative />}
              </div>
              <span className="ph-chipf" style={{ left: -30, top: 40 }}>
                ◐ {t('maker_chip_crop')}
              </span>
              <span className="ph-chipf" style={{ right: -40, top: 120 }}>
                ✦ {t('maker_chip_ring')}
              </span>
              <span className="ph-chipf" style={{ left: 0, bottom: 20 }}>
                ⬇ {t('maker_chip_size')}
              </span>
            </div>
          </div>
        </section>

        <section className="ph-sec ph-faq ph-rvl" aria-labelledby="faq">
          <h2 id="faq">{t('faq_title')}</h2>
          {faq.map((f) => (
            <details key={f.q} className="ph-q">
              <summary>
                {f.q} <span aria-hidden="true">+</span>
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>
      </div>
    </Reveal>
  );
}

export function homeJsonLd(faq: Array<{ q: string; a: string }>, url: string, name: string) {
  return [
    { '@context': 'https://schema.org', '@type': 'WebSite', name, url, potentialAction: { '@type': 'SearchAction', target: `${url}/search?q={query}`, 'query-input': 'required name=query' } },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];
}
