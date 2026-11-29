import type { CSSProperties } from 'react';
import { cardTitle } from './words';

import { getPublished, type PfpImageWithTags } from '@/shared/models/pfp';

import { PAGE_MATCH } from './page-tags';

/**
 * Gallery data types and the data access used by the PFPHive pages.
 *
 * Until the pfp_image / pfp_tag tables (docs/pfphive/SITE-SPEC.md §4) exist
 * and the first production batch is published, the functions below return
 * SAMPLE data built from the 7 illustrations in /public/assets. The sample
 * `preview` style (crop + tint) only exists so the layout can be judged with
 * so few images; real images never carry it. Replace the bodies of the
 * exported getters with database queries and keep their signatures.
 */

export type PfpType = 'pfp' | 'banner' | 'icon';

export type PfpImage = {
  id: number;
  slug: string;
  type: PfpType;
  src: string;
  width: number;
  height: number;
  alt: string;
  /** short display title for grid labels */
  title?: string;
  tags: string[];
  mainColor: string;
  /** color tag (pink, purple, …) for the color filter */
  color?: string;
  /** published at, ms (for the New sort) */
  at?: number;
  badge?: 'new' | 'hot' | 'set';
  downloads: number;
  /** true for placeholder art (not in the database; downloads are not counted) */
  sample?: boolean;
  /** matching / profile set this image belongs to */
  setId?: number;
  setRole?: string;
  /** sample-only visual variation; absent on real images */
  preview?: CSSProperties;
};

export type PfpCategory = {
  slug: string;
  name: string;
  count: number;
  cover: PfpImage;
};

export type PfpSet = {
  id: number;
  slug: string;
  name: string;
  palette: string[];
  pfp: PfpImage;
  banner: PfpImage;
};

export type TagCount = { slug: string; name: string; count: number };

export type Creator = { name: string; tag: string; downloads: string; status: 'online' | 'idle' | 'dnd' | 'offline'; image: PfpImage };

const ART = ['chibi', 'cyberpunk', 'manga', 'fantasy', 'pastel', 'retro', 'hero'] as const;
const TINTS = [
  '',
  'hue-rotate(35deg)',
  'hue-rotate(-45deg) saturate(1.2)',
  'grayscale(1) contrast(1.15)',
  'hue-rotate(150deg)',
  'saturate(.75) brightness(.85)',
  'hue-rotate(80deg)',
  'hue-rotate(-90deg) saturate(1.3)',
];
const CROPS = ['center 25%', 'center 45%', '30% 30%', '70% 30%', 'center 15%'];
const SUBJECTS = ['girl', 'girl', 'girl', 'girl', 'girl', 'boy', 'girl'];
const MOODS = ['cute', 'cool', 'dark', 'dreamy', 'dreamy', 'cool', 'dreamy'];
const COLORS = ['#ff7ac8', '#b16cff', '#9a9a9a', '#c7a4ff', '#ff9ccf', '#ff5f6d', '#8b5cf6'];
const BADGES: Array<PfpImage['badge']> = [undefined, 'hot', undefined, 'set', undefined, 'new', undefined];

function sample(i: number, type: PfpType = 'pfp'): PfpImage {
  const art = ART[i % ART.length];
  const tint = TINTS[(i * 3) % TINTS.length];
  const subject = SUBJECTS[i % ART.length];
  const mood = MOODS[i % ART.length];
  const style = art === 'hero' ? 'anime' : art === 'pastel' ? 'soft pastel' : art;
  return {
    id: 1000 + i,
    slug: `${mood}-${style.replace(' ', '-')}-${subject}-${1000 + i}`,
    type,
    src: `/assets/${art}.webp`,
    width: 1024,
    height: 1024,
    alt: `${mood[0].toUpperCase()}${mood.slice(1)} ${style} ${subject} ${type === 'banner' ? 'discord banner' : 'pfp'}`,
    tags: [style, subject, mood],
    mainColor: COLORS[i % COLORS.length],
    badge: BADGES[(i * 5) % BADGES.length],
    downloads: ((i * 7919) % 90000) + 1200,
    preview: { filter: tint || undefined, objectPosition: CROPS[(i * 7) % CROPS.length] },
    sample: true,
  };
}

/* ---------- live snapshot of the published gallery ---------- */

type Row = PfpImageWithTags;
export type Live = {
  /** published images per gallery page id (PAGE_MATCH), best first */
  byPage: Record<string, PfpImage[]>;
  /** one distinct cover per page (scarce pages pick first), so cards never repeat */
  coverOf: Record<string, PfpImage>;
  /** page ids each image belongs to */
  pagesOf: Record<number, string[]>;
  pfps: PfpImage[];
  banners: PfpImage[];
  sets: PfpSet[];
  newWeek: number;
  downloads: number;
  at: number;
};

const EMPTY: Live = { coverOf: {}, byPage: {}, pagesOf: {}, pfps: [], banners: [], sets: [], newWeek: 0, downloads: 0, at: 0 };
let SNAP: Live | null = null;
let pending: Promise<Live> | null = null;

const slugsOf = (r: Row) => new Set(r.tags.map((t) => t.slug));

function buildSets(banners: Row[], pfps: Row[]): PfpSet[] {
  const used = new Set<number>();
  return banners.map((b, i) => {
    const bt = slugsOf(b);
    let best = pfps[0];
    let score = -1;
    for (const p of pfps) {
      if (used.has(p.id)) continue;
      const s = p.tags.filter((t) => t.dimension !== 'platform' && bt.has(t.slug)).length + (p.mainColor && p.mainColor === b.mainColor ? 1 : 0);
      if (s > score) [best, score] = [p, s];
    }
    if (best) used.add(best.id);
    let palette: string[] = [];
    try {
      palette = JSON.parse(b.palette || '[]').slice(0, 3);
    } catch {}
    const banner = toPfpImage(b);
    return { id: b.id, slug: b.slug, name: banner.title || `Set ${i + 1}`, palette: palette.length ? palette : [banner.mainColor], pfp: best ? toPfpImage(best) : banner, banner };
  });
}

async function buildLive(): Promise<Live> {
  // every published row (large cap instead of LIMIT -1, which only SQLite accepts)
  const [p, b] = await Promise.all([getPublished({ type: 'pfp', sort: 'top', limit: 100000 }), getPublished({ type: 'banner', sort: 'top', limit: 100000 })]);
  const rows = [...p.items, ...b.items];
  const img = new Map(rows.map((r) => [r.id, toPfpImage(r)]));
  const byPage: Record<string, PfpImage[]> = {};
  const pagesOf: Record<number, string[]> = {};
  for (const [id, m] of Object.entries(PAGE_MATCH)) {
    byPage[id] = rows
      .filter((r) => (!m.type || r.type === m.type) && m.tags.every((t) => slugsOf(r).has(t)))
      .map((r) => {
        (pagesOf[r.id] ??= []).push(id);
        return img.get(r.id)!;
      });
  }
  const coverOf: Record<string, PfpImage> = {};
  const used = new Set<number>();
  const allPfps = p.items.map((r) => img.get(r.id)!);
  for (const id of Object.keys(byPage).sort((a, b) => byPage[a].length - byPage[b].length)) {
    const pool = byPage[id].length ? byPage[id] : allPfps;
    const pick = pool.find((im) => !used.has(im.id)) ?? allPfps.find((im) => !used.has(im.id)) ?? pool[0];
    if (pick) {
      coverOf[id] = pick;
      used.add(pick.id);
    }
  }
  const week = Date.now() - WEEK;
  return {
    coverOf,
    byPage,
    pagesOf,
    pfps: p.items.map((r) => img.get(r.id)!),
    banners: b.items.map((r) => img.get(r.id)!),
    sets: buildSets(b.items, p.items),
    newWeek: rows.filter((r) => r.publishedAt && new Date(r.publishedAt).getTime() > week).length,
    downloads: rows.reduce((s, r) => s + (r.downloads || 0), 0),
    at: Date.now(),
  };
}

/** Published gallery, cached for 60 s. Call before rendering anything that uses cover() or counts. */
export async function loadLive(): Promise<Live> {
  if (SNAP && Date.now() - SNAP.at < 60_000) return SNAP;
  pending ??= buildLive()
    .then((s) => (SNAP = s))
    .catch(() => SNAP ?? EMPTY)
    .finally(() => {
      pending = null;
    });
  return SNAP ?? pending;
}

export const live = () => SNAP ?? EMPTY;
export const liveCount = (pageId: string) => live().byPage[pageId]?.length ?? 0;

function seedOf(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** A real image for a page card: its own best image, else any published one. */
export function liveCover(pageId: string, k = 0): PfpImage | undefined {
  if (k === 0 && live().coverOf[pageId]) return live().coverOf[pageId];
  const own = live().byPage[pageId];
  if (own?.length) return own[k % own.length];
  const all = live().pfps;
  return all.length ? all[(seedOf(pageId) + k) % all.length] : undefined;
}

/* ---------- home ---------- */

const STATUSES: Creator['status'][] = ['online', 'idle', 'dnd', 'online', 'offline'];
const BENTO_ORDER = ['anime', 'aesthetic', 'matching', 'dark', 'cute', 'boy', 'cat', 'girl', 'moody', 'sad', 'ig', 'line', 'x', 'kakao', 'discord', 'wechat', 'cool'];

export async function getHomeData(locale = 'en') {
  const L = await loadLive();
  const { siteFor } = await import('./site');
  const site = siteFor(locale);
  const trendingRaw = await getPublished({ sort: 'trending', type: 'pfp', limit: 21 }).catch(() => null);
  const trending = trendingRaw?.items.length ? trendingRaw.items.map(toPfpImage) : L.pfps.slice(0, 21);
  // honeycomb shows a different slice than the trending grid
  const honeycomb = [...L.pfps].reverse().slice(0, 19);
  const pageName = (im: PfpImage) => {
    const id = (L.pagesOf[im.id] ?? []).find((x) => x !== 'anime' && site.byId[x]?.kind === 'category') ?? (L.pagesOf[im.id] ?? []).find((x) => site.byId[x]);
    return id ? site.byId[id].anchor : im.title || '';
  };
  const creators: Creator[] = L.pfps.slice(0, 16).map((im, i) => ({ name: pageName(im), tag: cardTitle(im, locale), downloads: im.downloads ? String(im.downloads) : '', status: STATUSES[i % STATUSES.length], image: im }));
  const ranked = [...site.categories].sort((a, b) => liveCount(b.id) - liveCount(a.id));
  const quickTags: TagCount[] = ranked.slice(0, 6).map((p) => ({ slug: p.id, name: p.anchor, count: liveCount(p.id) }));
  const ordered = [...BENTO_ORDER.map((id) => site.byId[id]).filter((p) => p?.kind === 'category'), ...site.categories].filter((p, i, a) => a.indexOf(p) === i);
  const categories: PfpCategory[] = ordered.slice(0, 8).map((p) => ({ slug: p.id, name: p.anchor, count: liveCount(p.id), cover: liveCover(p.id) ?? artImage(p.art) }));
  const left = new Set<number>();
  const right = new Set<number>();
  for (const img of L.pfps) {
    if (img.setId == null) continue;
    if (img.setRole === 'left') left.add(img.setId);
    if (img.setRole === 'right') right.add(img.setId);
  }
  const pairCount = [...left].filter((id) => right.has(id)).length;
  const feat = site.byId.dark ?? ranked[0];
  return {
    stats: { pfps: L.pfps.length, banners: L.banners.length, sets: pairCount },
    honeycomb,
    creators,
    quickTags,
    trending,
    categories,
    sets: L.sets.slice(0, 3),
    hasBanners: !!site.byId.banners,
    featuredTag: { name: feat.anchor, count: liveCount(feat.id), href: feat.kind === 'tag' ? `/tag/${feat.id}` : `/pfps/${feat.id}` },
  };
}

export type HomeData = Awaited<ReturnType<typeof getHomeData>>;

/* ---------- inner pages ---------- */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Published images for one gallery page (empty while the page has none yet). */
export async function getPageImages(pageId: string, _label = '', n = 24): Promise<PfpImage[]> {
  await loadLive();
  return (live().byPage[pageId] ?? []).slice(0, n);
}

export async function getSets(): Promise<PfpSet[]> {
  return (await loadLive()).sets;
}

/** One cover image from the 7 sample illustrations (last-resort placeholder before anything is published). */
export function artImage(art: string, tint?: string, alt = ''): PfpImage {
  const i = Math.max(0, ART.indexOf(art as (typeof ART)[number]));
  return { ...sample(i), alt: alt || sample(i).alt, preview: tint ? { filter: tint } : undefined };
}

export function bannerImage(): PfpImage {
  return live().banners[0] ?? { ...sample(6, 'banner'), preview: { objectPosition: 'center 30%' } };
}

/* ---------- single image page ---------- */

/** One published image with its matching partner, the gallery pages it is in, similar images and neighbours. */
export async function getImageDetail(slug: string) {
  const L = await loadLive();
  const all = [...L.pfps, ...L.banners];
  const img = all.find((x) => x.slug === slug);
  if (!img) return null;
  const partner = img.setId ? all.find((x) => x.setId === img.setId && x.id !== img.id) : undefined;
  const mine = new Set(L.pagesOf[img.id] ?? []);
  const shared = (x: PfpImage) => (L.pagesOf[x.id] ?? []).filter((id) => mine.has(id)).length + x.tags.filter((t) => img.tags.includes(t)).length;
  const pool = (img.type === 'banner' ? L.banners : L.pfps).filter((x) => x.id !== img.id && x.id !== partner?.id);
  const similar = pool
    .map((x, i) => ({ x, s: shared(x), i }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, 12)
    .map((v) => v.x);
  const list = img.type === 'banner' ? L.banners : L.pfps;
  const at = list.findIndex((x) => x.id === img.id);
  return {
    img,
    partner,
    pages: [...mine],
    similar,
    prev: list[(at - 1 + list.length) % list.length],
    next: list[(at + 1) % list.length],
  };
}

/** Every published image (slugs for the sitemap). */
export async function allImages(): Promise<PfpImage[]> {
  const L = await loadLive();
  return [...L.pfps, ...L.banners];
}

/** Starter images in the PFP Maker: real published pfps (sample art only before anything is published). */
export async function makerLibrary(): Promise<string[]> {
  const L = await loadLive();
  return L.pfps.length ? L.pfps.slice(0, 8).map((p) => p.src) : ART.map((a) => `/assets/${a}.webp`);
}

/* ---------- database → gallery ---------- */

const WEEK = 7 * 24 * 3600 * 1000;

/** Gallery files live in R2 in production (same key as the /pfp/... path); local dev keeps public/. */
const IMAGE_BASE = (process.env.NEXT_PUBLIC_PFP_IMAGE_BASE || '').replace(/\/$/, '');
const fileUrl = (key: string) => (IMAGE_BASE && key.startsWith('/pfp/') ? IMAGE_BASE + key : key);

export function toPfpImage(r: PfpImageWithTags): PfpImage {
  const pick = (d: string) => r.tags.filter((t) => t.dimension === d).map((t) => t.nameEn.toLowerCase());
  const styles = pick('style');
  const style = styles[0] ?? 'anime';
  const subject = pick('subject')[0] ?? '';
  const mood = pick('mood')[0] ?? '';
  const fresh = r.publishedAt && Date.now() - new Date(r.publishedAt).getTime() < WEEK;
  return {
    id: r.id,
    slug: r.slug,
    type: (r.type as PfpType) || 'pfp',
    src: fileUrl(r.fileKey),
    width: r.width || 1024,
    height: r.height || 1024,
    alt: r.altEn || `${cap(mood)} ${style} ${subject} pfp`.replace(/\s+/g, ' ').trim(),
    title: cap([mood, subject].filter(Boolean).join(' ') || style),
    tags: [...(styles.length ? styles : [style]), subject, mood].filter(Boolean),
    mainColor: r.mainColor || '#b16cff',
    color: pick('color')[0],
    at: r.publishedAt ? new Date(r.publishedAt).getTime() : undefined,
    badge: r.setId ? 'set' : fresh ? 'new' : undefined,
    downloads: r.downloads,
    ...(r.setId ? { setId: r.setId, setRole: r.setRole || '' } : {}),
  };
}
