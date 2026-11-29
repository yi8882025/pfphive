import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

import { localeTags } from '@/config/locale';
import { Link } from '@/core/i18n/navigation';
import { localizedUrl } from '@/shared/lib/seo';
import { DownloadBox, FavButton, Gallery } from '@/shared/pfp/client';
import { pageHref } from '@/shared/pfp/content';
import { getImageDetail, liveCount, type PfpImage } from '@/shared/pfp/data';
import { absUrl, brand, Breadcrumbs, breadcrumbLd, galleryLabels, JsonLd } from '@/shared/pfp/Inner';
import { Pic } from '@/shared/pfp/Pic';
import type { SeoPage } from '@/shared/pfp/seo-types';
import { OWN_LOCALES, siteFor } from '@/shared/pfp/site';
import { uiFor } from '@/shared/pfp/ui';

type Props = { params: Promise<{ locale: string; slug: string }> };

// images are published from the admin; refresh every 5 minutes
export const revalidate = 300;
// Rendered per request like the home page ([locale] has no static params and the shell reads the request).
// Unknown slugs 404 via find()/notFound().
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Gallery pages of this locale that contain the image, most specific first. */
function pagesIn(locale: string, ids: string[]): SeoPage[] {
  const site = siteFor(locale);
  return ids
    .map((id) => site.byId[id])
    .filter((p): p is SeoPage => !!p && p.tool !== 'invisible')
    .sort((a, b) => liveCount(a.id) - liveCount(b.id));
}

function names(locale: string, img: PfpImage, pages: SeoPage[]) {
  const site = siteFor(locale);
  const ui = uiFor(locale);
  const main = (img.setId ? pages.find((p) => p.id === 'matching') : undefined) ?? pages.find((p) => p.kind === 'category') ?? pages[0];
  if (site.own) {
    const name = main?.anchor ?? ui.pfps;
    return { h1: `${name} No.${img.id}`, title: ui.dTitle(name, img.id), desc: ui.dDesc(`${name} No.${img.id}`), main };
  }
  const alt = cap(img.alt);
  return { h1: alt, title: ui.dTitle(alt, img.id), desc: ui.dDesc(alt), main };
}

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const d = await getImageDetail(slug);
  if (!d) return {};
  const site = siteFor(locale);
  const n = names(locale, d.img, pagesIn(locale, d.pages));
  const path = `/pfp/${slug}`;
  const indexed = locale === 'en' || site.own;
  const canonical = localizedUrl(path, indexed ? locale : 'en');
  const languages: Record<string, string> = {};
  for (const l of ['en', ...OWN_LOCALES]) languages[localeTags[l] || l] = localizedUrl(path, l);
  languages['zh-HK'] = localizedUrl(path, 'zh-TW');
  languages['x-default'] = localizedUrl(path, 'en');
  return {
    title: { absolute: `${n.title} | ${brand()}` },
    description: n.desc,
    alternates: { canonical, languages },
    ...(indexed ? {} : { robots: { index: false, follow: true } }),
    openGraph: { title: n.title, description: n.desc, url: canonical, siteName: brand(), type: 'website', images: [{ url: absUrl(d.img.src), width: d.img.width, height: d.img.height, alt: d.img.alt }] },
    twitter: { card: 'summary_large_image', title: n.title, description: n.desc, images: [absUrl(d.img.src)] },
  };
}

export default async function Page({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const d = await getImageDetail(slug);
  if (!d) notFound();
  const { img, partner, similar, prev, next } = d;
  const ui = uiFor(locale);
  const labels = await galleryLabels();
  const pages = pagesIn(locale, d.pages);
  const n = names(locale, img, pages);
  const isBanner = img.type === 'banner';
  const trail = [{ name: ui.home, path: '/' }, ...(n.main ? [{ name: n.main.anchor, path: pageHref(n.main) }] : []), { name: n.h1 }];
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ImageObject',
        '@id': localizedUrl(`/pfp/${slug}`, locale),
        name: n.h1,
        description: img.alt,
        contentUrl: absUrl(img.src),
        thumbnailUrl: absUrl(img.src),
        width: img.width,
        height: img.height,
        encodingFormat: 'image/webp',
        creditText: 'PFPHive',
        creator: { '@type': 'Organization', name: 'PFPHive' },
        copyrightNotice: 'PFPHive',
        license: absUrl('/terms-of-service'),
        acquireLicensePage: absUrl('/terms-of-service'),
      },
      breadcrumbLd(trail, `/pfp/${slug}`),
    ],
  };
  const sizes: Array<[string, number]> = labels.realSizes ?? [
    ['128', 128],
    ['80', 80],
    ['40', 40],
    ['24', 24],
  ];

  return (
    <>
      <JsonLd data={ld} />
      <section className="ph-ihero ph-dhero">
        <div className="ph-orb ph-o1" style={{ background: img.mainColor }} />
        <div className="ph-orb ph-o2" />
        <div className="ph-gridbg" />
        <div className="ph-wrap">
          <Breadcrumbs trail={trail} />
          <div className={`ph-dgrid${isBanner ? ' wide' : ''}`}>
            <div className="ph-dimg">
              <Pic img={img} sizes={isBanner ? '(max-width:960px) 100vw, 760px' : '(max-width:960px) 100vw, 560px'} priority />
              <Link href={`/pfp/${prev.slug}`} className="ph-lnav p" aria-label={ui.dPrev}>
                ‹
              </Link>
              <Link href={`/pfp/${next.slug}`} className="ph-lnav n" aria-label={ui.dNext}>
                ›
              </Link>
            </div>
            <div className="ph-dside">
              <span className="ph-kick" style={{ paddingLeft: 8 }}>
                <span className="ph-kdot" style={{ background: img.mainColor, boxShadow: `0 0 10px ${img.mainColor}` }} />
                {partner ? ui.dPartner : n.main?.anchor ?? ui.pfps}
              </span>
              <h1 className="ph-dh1">{n.h1}</h1>
              <p className="ph-ilead">{ui.dLead}</p>
              {pages.length > 0 && (
                <div className="ph-chips" aria-label={ui.dIn}>
                  {pages.slice(0, 6).map((p) => (
                    <Link key={p.id} href={pageHref(p)} className="ph-chip">
                      {p.anchor}
                    </Link>
                  ))}
                </div>
              )}
              <DownloadBox img={img} partner={partner} labels={labels} both={ui.dBoth} fmt={ui.dFmt} />
              <div className="ph-lbtns">
                <FavButton id={img.id} label={ui.fav} done={ui.faved} text />
                <Link className="ph-btn" href={`/random${n.main ? `?in=${n.main.id}` : ''}`} prefetch={false}>
                  {ui.rnd}
                </Link>
              </div>
              <div className="ph-lbtns">
                {!isBanner && (
                  <Link className="ph-btn" href={`/discord-pfp-maker?img=${encodeURIComponent(img.src)}`}>
                    {ui.dEdit}
                  </Link>
                )}
                <Link className="ph-btn" href={`/ai-pfp-generator?prompt=${encodeURIComponent(img.alt)}`}>
                  {ui.dGen}
                </Link>
              </div>
              <p className="ph-dlic">
                {ui.dLicense} <Link href="/terms-of-service">{ui.dTerms}</Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="ph-wrap">
        {partner && (
          <section className="ph-sec ph-dpairsec" aria-labelledby="ph-pair">
            <div className="ph-sh">
              <div>
                <h2 id="ph-pair">
                  <span className="ph-gt">{ui.dPartner}</span>
                </h2>
                <p>{ui.dPartnerLead}</p>
              </div>
            </div>
            <div className="ph-dpair">
              {(img.setRole === 'right' ? [partner, img] : [img, partner]).map((x) => (
                <Link key={x.id} href={`/pfp/${x.slug}`} className={`ph-dpc${x.id === img.id ? ' on' : ''}`} aria-label={x.alt}>
                  <Pic img={x} sizes="220px" decorative />
                </Link>
              ))}
              <span className="ph-dhrt" aria-hidden="true">
                ♥
              </span>
            </div>
          </section>
        )}

        {!isBanner && (
          <section className="ph-sec" aria-labelledby="ph-prev">
            <div className="ph-sh">
              <div>
                <h2 id="ph-prev">{ui.dPreview}</h2>
              </div>
            </div>
            <div className="ph-dprevs">
              <div className="ph-dsz">
                {sizes.map(([label, px]) => (
                  <div key={label}>
                    <span style={{ width: px, height: px }}>
                      <Pic img={img} sizes={`${px * 2}px`} decorative />
                    </span>
                    {label}
                  </div>
                ))}
              </div>
              <div className="ph-dchat" aria-hidden="true">
                {[0, 1, 2].map((k) => (
                  <div key={k} className="ph-dmsg">
                    <span className="ph-dav">
                      <Pic img={k === 1 && partner ? partner : img} sizes="40px" decorative />
                    </span>
                    <span>
                      <b>{k === 1 && partner ? '♥' : labels.yourName}</b>
                      <i style={{ width: [180, 120, 220][k] }} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {similar.length > 0 && (
          <section className="ph-sec" aria-labelledby="ph-sim">
            <div className="ph-sh">
              <div>
                <h2 id="ph-sim">
                  <span className="ph-gt">{ui.dSimilar}</span>
                </h2>
              </div>
              {n.main && (
                <Link href={pageHref(n.main)} className="ph-l">
                  {n.main.anchor} →
                </Link>
              )}
            </div>
            <Gallery items={similar} labels={labels} banner={partner ?? img} variant={isBanner ? 'banner' : 'grid'} />
          </section>
        )}

        <nav className="ph-dnav" aria-label="Pager">
          <Link href={`/pfp/${prev.slug}`} className="ph-btn">
            {ui.dPrev}
          </Link>
          <Link href="/random" className="ph-btn" prefetch={false}>
            {ui.rnd}
          </Link>
          <Link href={`/pfp/${next.slug}`} className="ph-btn">
            {ui.dNext}
          </Link>
        </nav>
      </div>
    </>
  );
}
