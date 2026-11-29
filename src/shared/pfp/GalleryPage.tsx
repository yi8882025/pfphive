import { Link } from '@/core/i18n/navigation';

import { FilterGallery } from './client';
import { pageById, pageHref } from './content';
import { getPageImages, getSets, live, liveCount, loadLive, type PfpImage } from './data';
import {
  absUrl,
  countLabel,
  Breadcrumbs,
  breadcrumbLd,
  collectionLd,
  cover,
  crumbsFor,
  FaqSection,
  faqLd,
  fmt,
  galleryLabels,
  gridInserts,
  GuideSection,
  H1,
  HexCollage,
  JsonLd,
  LinkedChips,
  plainChips,
  RelatedGrid,
} from './Inner';
import { Pic } from './Pic';
import type { SeoPage } from './seo-types';
import { INVISIBLE_SIZES } from './invisible';
import { getSite, type Site } from './site';
import { CopyInvisibleName, GenTool, InvisibleButton } from './tools';
import { getUi, type Ui } from './ui';

/** Tag pages that belong under a page (children) + tags it relates to. */
function linkedTags(p: SeoPage, site: Site) {
  const children = site.PAGES.filter((x) => x.kind === 'tag' && x.parent === p.id).map((x) => x.id);
  const related = p.related.filter((id) => site.byId[id]?.kind === 'tag');
  return [...new Set([...children, ...related])].filter((id) => id !== p.id).slice(0, 4);
}

/** Non-tag related pages (categories, banners), topped up with siblings. */
function linkedCollections(p: SeoPage, exclude: string[], site: Site) {
  const ids = [...(p.parent ? [p.parent] : []), ...p.related.filter((id) => site.byId[id] && site.byId[id].kind !== 'tag')];
  const siblings = site.categories.map((x) => x.id);
  return [...new Set([...ids, ...siblings])].filter((id) => id !== p.id && !exclude.includes(id)).slice(0, 4);
}

function graph(p: SeoPage, images: PfpImage[], ui: Ui, site: Site) {
  const path = pageHref(p);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      collectionLd({ path, name: p.title, description: p.description, images }),
      breadcrumbLd(crumbsFor(p, ui, site.byId), path),
      faqLd(p.faq),
    ],
  };
}

function Orbs({ c1 }: { c1?: string }) {
  return (
    <>
      <div className="ph-orb ph-o1" style={c1 ? { background: c1 } : undefined} />
      <div className="ph-orb ph-o2" />
      <div className="ph-gridbg" />
    </>
  );
}

/** Shown instead of the grid while a page has no published images yet. */
function Growing({ p, ui }: { p: SeoPage; ui: Ui }) {
  const peek = live().pfps.slice(0, 6);
  return (
    <div className="ph-wrap">
      <div className="ph-grow">
        <div className="ph-grow-art" aria-hidden="true">
          {peek.map((im) => (
            <span key={im.id}>
              <Pic img={im} sizes="72px" decorative />
            </span>
          ))}
        </div>
        <h2>{ui.growing}</h2>
        <p>{ui.growingText}</p>
        <div className="ph-ibtns" style={{ justifyContent: 'center' }}>
          <Link href={`/ai-pfp-generator?prompt=${encodeURIComponent(p.keyword)}`} className="ph-btn pri">
            {ui.generate}
          </Link>
          <Link href="/pfps" className="ph-btn">
            {ui.allCats}
          </Link>
        </div>
      </div>
    </div>
  );
}

const faqLabel = (p: SeoPage, site: Site) => (site.own ? p.anchor : p.keyword.replace(/^\w/, (c) => c.toUpperCase()));

/* ------------------------------ category / banners ------------------------------ */

export async function CategoryView({ p }: { p: SeoPage }) {
  const isBanner = p.kind === 'banners';
  const [L, site, ui, labels] = await Promise.all([loadLive(), getSite(), getUi(), galleryLabels()]);
  const [images, sets] = await Promise.all([getPageImages(p.id, p.keyword, Infinity), getSets()]);
  const count = liveCount(p.id);
  const hero = images.length ? images : isBanner ? L.banners : L.pfps;
  const tags = linkedTags(p, site);
  const collections = linkedCollections(p, tags, site);
  const fresh = (L.byPage[p.id] ?? []).filter((im) => im.badge === 'new').length;
  const downloads = (L.byPage[p.id] ?? []).reduce((s, im) => s + im.downloads, 0);
  const noun = isBanner ? ui.bannerNoun : ui.noun;
  return (
    <>
      <JsonLd data={graph(p, images, ui, site)} />
      <section className="ph-ihero">
        <Orbs />
        <div className="ph-wrap">
          <Breadcrumbs trail={crumbsFor(p, ui, site.byId)} />
          <div className="ph-ihg">
            <div>
              <span className="ph-kick" style={{ paddingLeft: 8 }}>
                <span className="ph-kdot" />
                {isBanner ? ui.bannerKick : ui.categoryKick}
              </span>
              <H1 p={p} />
              <p className="ph-ilead">{p.description}</p>
              <div className="ph-istats">
                {count > 0 && (
                  <div>
                    <b className="ph-gt">{fmt(count)}</b>
                    <small>{noun}</small>
                  </div>
                )}
                {fresh > 0 && (
                  <div>
                    <b>{fresh}</b>
                    <small>{ui.newWeek}</small>
                  </div>
                )}
                {downloads > 0 && (
                  <div>
                    <b>{fmt(downloads)}</b>
                    <small>{ui.downloads}</small>
                  </div>
                )}
                <div>
                  <b>{fmt(isBanner ? L.banners.length : L.pfps.length)}</b>
                  <small>{ui.inGallery}</small>
                </div>
              </div>
              <div className="ph-ibtns">
                {count > 0 && (
                  <a href="#gallery" className="ph-btn pri">
                    {ui.browse(count)}
                  </a>
                )}
                <Link href={`/ai-pfp-generator?prompt=${encodeURIComponent(p.keyword)}`} className={`ph-btn${count > 0 ? '' : ' pri'}`}>
                  {ui.generate}
                </Link>
                {count > 1 && (
                  <Link href={`/random?in=${p.id}`} className="ph-btn" prefetch={false}>
                    {ui.rndHere}
                  </Link>
                )}
              </div>
            </div>
            {isBanner ? (
              hero[0] && (
                <div className="ph-chex" aria-hidden="true">
                  <div className="ph-dprev" style={{ width: '100%', maxWidth: 520, marginLeft: 'auto' }}>
                    <div className="ph-bn" style={{ height: 180 }}>
                      <Pic img={hero[0]} sizes="520px" decorative priority />
                    </div>
                    <div className="ph-r">
                      <span className="ph-av" style={{ width: 92, height: 92 }}>
                        <Pic img={sets[0]?.pfp ?? L.pfps[0] ?? hero[0]} sizes="92px" decorative />
                      </span>
                      <div>
                        <b>yourname</b>
                        <small>{ui.setParts}</small>
                      </div>
                    </div>
                  </div>
                </div>
              )
            ) : (
              hero.length > 0 && (
                <HexCollage
                  images={hero.slice(0, 10)}
                  badge={
                    <>
                      <b className="ph-gt">{fmt(count || L.pfps.length)}</b>
                      {count ? noun : ui.inGallery}
                    </>
                  }
                />
              )
            )}
          </div>
        </div>
      </section>

      {images.length ? (
        <div id="gallery">
          <FilterGallery
            sticky
            chips={plainChips(p)}
            linkedChips={<LinkedChips p={p} />}
            items={images}
            labels={labels}
            banner={sets[0]?.banner ?? images[0]}
            inserts={isBanner ? [] : gridInserts(p, sets, images, ui, site.byId)}
            total={count}
            sortLabels={ui.sorts}
            colors={!isBanner}
            variant={isBanner ? 'banner' : 'grid'}
            resultLabel={
              <h2>
                <b>{count}</b> {site.own ? noun : p.keyword.replace(/ pfp$/, ' pfps')}
              </h2>
            }
            emptyText={ui.empty}
          />
        </div>
      ) : (
        <Growing p={p} ui={ui} />
      )}

      <div className="ph-wrap">
        {isBanner && <SetsRow />}
        <GuideSection p={p} accents={tags.length ? tags : p.related.filter((id) => site.byId[id]).slice(0, 3)} />
        <RelatedGrid ids={collections} />
        <FaqSection faq={p.faq} label={faqLabel(p, site)} word={site.own ? ui.faq : 'FAQ'} />
      </div>
    </>
  );
}

async function SetsRow() {
  const [sets, ui] = await Promise.all([getSets(), getUi()]);
  if (!sets.length) return null;
  return (
    <section className="ph-sec" aria-labelledby="ph-sets">
      <div className="ph-sh">
        <div>
          <h2 id="ph-sets">
            {ui.setsTitle} <span className="ph-gt">{ui.setsAccent}</span>
          </h2>
          <p>{ui.setsLead}</p>
        </div>
      </div>
      <div className="ph-sets">
        {sets.map((s) => (
          <article key={s.id} className="ph-set">
            <div className="ph-bn">
              <Pic img={s.banner} sizes="420px" decorative />
            </div>
            <div className="ph-bd">
              <div className="ph-rw">
                <span className="ph-av">
                  <span>
                    <Pic img={s.pfp} sizes="84px" decorative />
                  </span>
                  <span className="ph-dot" />
                </span>
                <span className="ph-ic">
                  <Pic img={s.pfp} sizes="44px" decorative />
                </span>
              </div>
              <b>{s.name}</b>
              <small>{ui.setParts}</small>
              <div className="ph-ft">
                <div className="ph-pal">
                  {s.palette.map((c, ci) => (
                    <i key={ci} style={{ background: c }} />
                  ))}
                </div>
                <a className="ph-btn sm pri" href={s.banner.src} download={`${s.slug}-banner.webp`}>
                  {ui.getSet}
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------ tag ------------------------------ */

export async function TagView({ p }: { p: SeoPage }) {
  if (p.tool === 'invisible') return <InvisibleView p={p} />;
  const [L, site, ui, labels] = await Promise.all([loadLive(), getSite(), getUi(), galleryLabels()]);
  const [images, sets] = await Promise.all([getPageImages(p.id, p.keyword, Infinity), getSets()]);
  const count = liveCount(p.id);
  const parent = p.parent ? site.byId[p.parent] : undefined;
  const tags = linkedTags(p, site).concat(parent ? site.PAGES.filter((x) => x.kind === 'tag' && x.parent === parent.id && x.id !== p.id).map((x) => x.id) : []);
  const accents = [...new Set(tags)].slice(0, 4);
  const collections = linkedCollections(p, accents, site);
  const subjects = (plainChips(p).map((c) => c.name).slice(0, 5).length >= 3 ? plainChips(p).map((c) => c.name) : ['Girl', 'Boy', 'Cat', 'Demon', 'Samurai']).slice(0, 5);
  const stack = images.length ? images : L.pfps;
  return (
    <>
      <JsonLd data={graph(p, images, ui, site)} />
      <section className="ph-ihero">
        <span className="ph-tbg" aria-hidden="true">
          <Pic img={cover(p)} sizes="60vw" decorative />
        </span>
        <Orbs c1="#5b21b6" />
        <div className="ph-wrap">
          <Breadcrumbs trail={crumbsFor(p, ui, site.byId)} />
          <div className="ph-ihg tg">
            <div>
              <span className="ph-kick" style={{ paddingLeft: 8 }}>
                <span className="ph-kdot" style={{ background: '#ff5fc8', boxShadow: '0 0 10px #ff5fc8' }} />
                {ui.tagKick}
                {parent ? ` · ${parent.anchor}` : ''}
              </span>
              <H1 p={p} />
              <p className="ph-ilead">{p.description}</p>
              <div className="ph-stack">
                <div className="ph-stk" aria-hidden="true">
                  {stack.slice(0, 5).map((im) => (
                    <span key={im.id}>
                      <Pic img={im} sizes="40px" decorative />
                    </span>
                  ))}
                </div>
                <span>
                  <b>{ui.nPfps(count)}</b>
                </span>
              </div>
              <div className="ph-tchips">
                {parent && (
                  <Link href={pageHref(parent)} className="ph-chip">
                    {parent.anchor} <small>{liveCount(parent.id)}</small>
                  </Link>
                )}
                <LinkedChips p={p} />
              </div>
            </div>
            <GenTool keyword={p.keyword} subjects={subjects} images={stack.slice(0, 6)} />
          </div>
        </div>
      </section>

      {images.length ? (
        <div id="gallery" className="ph-wrap">
          <FilterGallery
            chips={plainChips(p)}
            linkedChips={null}
            items={images}
            labels={labels}
            banner={sets[0]?.banner ?? images[0]}
            inserts={gridInserts(p, sets, images, ui, site.byId)}
            total={count}
            sortLabels={ui.sorts}
            colors
            resultLabel={
              <h2>
                <b>{count}</b> {p.keyword.replace(/ pfp$/, ' pfps')}
              </h2>
            }
            emptyText={ui.empty}
          />
        </div>
      ) : (
        <Growing p={p} ui={ui} />
      )}
      <div className="ph-wrap">
        <GuideSection p={p} accents={accents} />
        <RelatedGrid ids={collections} />
        <FaqSection faq={p.faq} label={faqLabel(p, site)} word={site.own ? ui.faq : 'FAQ'} />
      </div>
    </>
  );
}

/* ------------------------------ invisible ------------------------------ */

async function InvisibleView({ p }: { p: SeoPage }) {
  await loadLive();
  const site = await getSite();
  const ghost = cover(p);
  const accents = linkedTags(p, site);
  const path = pageHref(p);
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': absUrl(path), url: absUrl(path), name: p.title, description: p.description },
      {
        '@type': 'HowTo',
        name: 'How to set an invisible pfp on Discord',
        step: [
          'Download the transparent PNG in Discord size.',
          'Open User Settings → Profiles → Change Avatar.',
          'Upload the PNG and keep the default crop.',
          'Save, and add an invisible name if you want the full ghost look.',
        ].map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
      },
      breadcrumbLd(crumbsFor(p), path),
      faqLd(p.faq),
    ],
  };
  return (
    <>
      <JsonLd data={ld} />
      <section className="ph-ihero ph-ivh">
        <Orbs c1="#0e7490" />
        <div className="ph-wrap">
          <Breadcrumbs trail={crumbsFor(p)} />
          <div className="ph-ivg">
            <div className="ph-ghost" aria-hidden="true">
              <div className="ph-gch" />
              <span className="ph-gimg">
                <Pic img={ghost} sizes="340px" decorative priority />
              </span>
              <span className="ph-sp ph-s1">✦</span>
              <span className="ph-sp ph-s2">✧</span>
              <span className="ph-sp ph-s3">✦</span>
              <span className="ph-gtag">now you see me…</span>
            </div>
            <div>
              <span className="ph-kick" style={{ paddingLeft: 8 }}>
                <span className="ph-kdot" />
                Transparent PNG · made in your browser
              </span>
              <H1 p={p} />
              <p className="ph-ilead">{p.description}</p>
              <div className="ph-ibtns">
                <InvisibleButton />
                <CopyInvisibleName />
              </div>
              <p className="ph-free" style={{ textAlign: 'left', marginTop: 12 }}>
                Free · no watermark · works on Discord, Steam and most apps
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="ph-wrap">
        <section className="ph-sec" style={{ marginTop: 60 }} aria-labelledby="ph-size">
          <div className="ph-sh">
            <div>
              <h2 id="ph-size">
                Pick a <span className="ph-gt">size</span>
              </h2>
              <p>Every file is a 100% transparent PNG.</p>
            </div>
          </div>
          <div className="ph-szc">
            {INVISIBLE_SIZES.map((s, i) => (
              <div key={s.key} className="ph-sz">
                <div className={`ph-sck ${s.shape}`} aria-hidden="true" />
                <h3>{s.name}</h3>
                <small>{s.hint}</small>
                <InvisibleButton size={i} primary={i === 0} label="Download" className="sm" />
              </div>
            ))}
          </div>
        </section>

        <section className="ph-sec" aria-labelledby="ph-steps">
          <div className="ph-sh">
            <div>
              <h2 id="ph-steps">
                Go invisible in <span className="ph-gt">4 steps</span>
              </h2>
              <p>Takes about a minute.</p>
            </div>
          </div>
          <ol className="ph-steps4">
            <li className="ph-st4">
              <div className="ph-mui" aria-hidden="true">
                <div className="ph-file">
                  <div className="ph-fck" />
                  <div>
                    <b>invisible-pfp.png</b>
                    <small>1 KB · PNG</small>
                  </div>
                  <span className="ph-ok">✓</span>
                </div>
              </div>
              <h3>
                <em>1</em> Download the PNG
              </h3>
              <p>Grab the Discord size above. It looks blank — that’s the point.</p>
            </li>
            <li className="ph-st4">
              <div className="ph-mui" aria-hidden="true">
                <div className="ph-set2">
                  <div className="ph-sl">
                    <span>My Account</span>
                    <span className="a">Profiles</span>
                    <span>Privacy</span>
                    <span>Devices</span>
                  </div>
                  <div className="ph-sr">
                    <span className="ph-sav">
                      <Pic img={ghost} sizes="44px" decorative />
                    </span>
                    <span className="ph-chg">Change Avatar</span>
                  </div>
                </div>
              </div>
              <h3>
                <em>2</em> Open your profile settings
              </h3>
              <p>User Settings → Profiles → Change Avatar.</p>
            </li>
            <li className="ph-st4">
              <div className="ph-mui" aria-hidden="true">
                <div className="ph-dlg">
                  <small>Edit Image</small>
                  <div className="ph-dck" />
                  <div className="ph-dsl">
                    <i />
                  </div>
                  <span className="ph-apl">Apply</span>
                </div>
              </div>
              <h3>
                <em>3</em> Upload and keep the crop
              </h3>
              <p>Don’t zoom — the whole image is transparent anyway.</p>
            </li>
            <li className="ph-st4">
              <div className="ph-mui" aria-hidden="true">
                <div className="ph-ml2">
                  <div className="ph-r2 me">
                    <span className="ph-gh" />
                    <span className="ph-nm">ㅤ</span>
                    <i />
                  </div>
                  <div className="ph-r2">
                    <span className="ph-o">
                      <Pic img={cover(pageById.boy)} sizes="28px" decorative />
                    </span>
                    <span className="ph-nm">kai.exe</span>
                    <i />
                  </div>
                  <div className="ph-r2">
                    <span className="ph-o">
                      <Pic img={cover(pageById.cute)} sizes="28px" decorative />
                    </span>
                    <span className="ph-nm">yuzu</span>
                    <i />
                  </div>
                </div>
              </div>
              <h3>
                <em>4</em> Save — you’re a ghost
              </h3>
              <p>Add an invisible name and only your status dot remains.</p>
            </li>
          </ol>
        </section>

        <GuideSection p={p} accents={accents.length ? accents : p.related.slice(0, 4)} />
        <RelatedGrid ids={linkedCollections(p, accents, site)} />
        <FaqSection faq={p.faq} label="Invisible pfp" />
      </div>
    </>
  );
}

/* ------------------------------ hub ------------------------------ */

export async function HubView() {
  const [, site, ui] = await Promise.all([loadLive(), getSite(), getUi()]);
  const cats = [...site.categories].sort((a, b) => Number(liveCount(b.id) > 0) - Number(liveCount(a.id) > 0));
  const tags = site.PAGES.filter((x) => x.kind === 'tag');
  const banners = site.byId.banners;
  return (
    <>
      <section className="ph-ihero">
        <Orbs />
        <div className="ph-wrap">
          <Breadcrumbs trail={[{ name: ui.home, path: '/' }, { name: ui.pfps }]} />
          <div style={{ position: 'relative', marginTop: 18 }}>
            <h1 className="ph-ih1">
              {ui.hubTitle} <span className="ph-gt">{ui.hubAccent}</span>
            </h1>
            <p className="ph-ilead">{ui.hubLead}</p>
          </div>
        </div>
      </section>
      <div className="ph-wrap">
        <section className="ph-sec" style={{ marginTop: 50 }} aria-labelledby="ph-cats">
          <div className="ph-sh">
            <div>
              <h2 id="ph-cats">
                {ui.hubBrowse} <span className="ph-gt">{ui.hubBrowseAccent}</span>
              </h2>
              <p>{ui.hubCount(cats.length)}</p>
            </div>
          </div>
          <div className="ph-hubg">
            {[...cats, ...(banners ? [banners] : [])].map((c) => (
              <Link key={c.id} href={pageHref(c)} className="ph-bx">
                <Pic img={cover(c)} sizes="(max-width:960px) 50vw, 320px" decorative />
                <span className="ph-lb">
                  <span>
                    <h3>{c.anchor}</h3>
                    <small>{countLabel(c, ui)}</small>
                  </span>
                  <span className="ph-go" aria-hidden="true">
                    →
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
        {tags.length > 0 && (
          <section className="ph-sec" aria-labelledby="ph-tags">
            <div className="ph-sh">
              <div>
                <h2 id="ph-tags">
                  Popular <span className="ph-gt">tags</span>
                </h2>
                <p>Narrower collections people search for.</p>
              </div>
            </div>
            <div className="ph-taglist">
              {tags.map((t) => (
                <Link key={t.id} href={pageHref(t)} className="ph-chip">
                  {t.anchor} {liveCount(t.id) > 0 && <small>{liveCount(t.id)}</small>}
                </Link>
              ))}
            </div>
          </section>
        )}
        <section className="ph-sec ph-mcta" style={{ display: 'block', padding: '40px 44px' }}>
          <h2 style={{ margin: 0 }}>
            {ui.hubCta} <span className="ph-gt">{ui.hubCtaAccent}</span>
          </h2>
          <p>{ui.hubCtaText}</p>
          <Link href="/discord-pfp-maker" className="ph-btn pri">
            {ui.hubCtaBtn}
          </Link>
        </section>
      </div>
    </>
  );
}
