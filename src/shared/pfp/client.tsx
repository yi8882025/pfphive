'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocale } from 'next-intl';

import { Link, usePathname, useRouter } from '@/core/i18n/navigation';

import type { PfpImage } from './data';
import { Pic } from './Pic';
import { cardTitle, chipMatches, colorLabel, colorName, shownText, tagWord } from './words';

/* ---------- favorites (saved in localStorage, no account) ---------- */
const FAV_KEY = 'ph-favs';
const FAV_EVT = 'ph-favs';
function readFavs(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : [];
  } catch {
    return [];
  }
}
/** Saved image ids, newest first; updates in every component when one changes. */
export function useFavs() {
  const [favs, setFavs] = useState<number[]>([]);
  useEffect(() => {
    const sync = () => setFavs(readFavs());
    sync();
    window.addEventListener(FAV_EVT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(FAV_EVT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const toggle = useCallback((id: number) => {
    const cur = readFavs();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur].slice(0, 500);
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(FAV_EVT));
  }, []);
  return { favs, toggle };
}

/** Heart toggle. `inline` renders a span (for use inside a link tile). */
export function FavButton({ id, label, done, inline = false, text = false }: { id: number; label: string; done: string; inline?: boolean; text?: boolean }) {
  const { favs, toggle } = useFavs();
  const on = favs.includes(id);
  const props = {
    className: `ph-fav${on ? ' on' : ''}${text ? ' ph-btn' : ''}`,
    'aria-pressed': on,
    'aria-label': on ? done : label,
    title: on ? done : label,
    onClick: (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      toggle(id);
    },
  };
  const body = (
    <>
      <span aria-hidden="true">{on ? '♥' : '♡'}</span>
      {text && <span>{on ? done : label}</span>}
    </>
  );
  return inline ? (
    <span role="button" tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle(id))} {...props}>
      {body}
    </span>
  ) : (
    <button type="button" {...props}>
      {body}
    </button>
  );
}

/** Header link to the favorites page with a live count. */
export function FavLink({ label }: { label: string }) {
  const { favs } = useFavs();
  return (
    <Link href="/favorites" className="ph-hico" aria-label={label} title={label}>
      ♡{favs.length > 0 && <span className="ph-hcnt">{favs.length > 99 ? '99+' : favs.length}</span>}
    </Link>
  );
}

/* ---------- mobile navigation ---------- */

/** Hamburger button + slide-in drawer (phones). `children` = extra controls (language, account). */
export function MobileNav({
  label,
  closeLabel,
  main,
  cats,
  catsLabel,
  tools,
  toolsLabel,
  children,
}: {
  label: string;
  closeLabel: string;
  main: Array<[string, string]>;
  cats: Array<[string, string]>;
  catsLabel: string;
  tools: Array<[string, string]>;
  toolsLabel: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const links = (list: Array<[string, string]>) =>
    list.map(([name, href]) => (
      <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
        {name}
      </Link>
    ));
  return (
    <>
      <button type="button" className="ph-hico ph-mburg" aria-label={label} aria-expanded={open} onClick={() => setOpen(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      {open &&
        createPortal(
          <div className="ph ph-drw" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
            <nav className="ph-drwp">
              <div className="ph-drwh">
                <b>PFPHive</b>
                <button type="button" className="ph-hico" aria-label={closeLabel} onClick={() => setOpen(false)}>
                  ×
                </button>
              </div>
              <div className="ph-drwm">{links(main)}</div>
              <div className="ph-drwl">{catsLabel}</div>
              <div className="ph-drwc">{links(cats)}</div>
              <div className="ph-drwl">{toolsLabel}</div>
              <div className="ph-drwm">{links(tools)}</div>
              <div className="ph-drwx">{children}</div>
            </nav>
          </div>,
          document.body
        )}
    </>
  );
}

/** App-style bottom tab bar (phones). */
export function TabBar({ items }: { items: Array<{ href: string; label: string; icon: string; fav?: boolean }> }) {
  const pathname = usePathname();
  const { favs } = useFavs();
  return (
    <nav className="ph-tabbar" aria-label="Tabs">
      {items.map((it) => {
        const on = it.href === '/' ? pathname === '/' : pathname.startsWith(it.href);
        return (
          <Link key={it.href} href={it.href} aria-current={on ? 'page' : undefined} prefetch={it.href === '/random' ? false : undefined}>
            <span className="ph-tbi" aria-hidden="true">
              {it.icon}
              {it.fav && favs.length > 0 && <span className="ph-hcnt">{favs.length > 99 ? '99+' : favs.length}</span>}
            </span>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Favorites page body: loads the saved images by id. */
export function FavoritesView({ labels, empty, browse }: { labels: GalleryLabels; empty: string; browse: string }) {
  const { favs } = useFavs();
  const [items, setItems] = useState<PfpImage[] | null>(null);
  const key = favs.join(',');
  useEffect(() => {
    if (!key) {
      setItems([]);
      return;
    }
    let live = true;
    fetch(`/api/pfp/images?ids=${key}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: PfpImage[]) => {
        if (!live) return;
        const byId = new Map(list.map((x) => [x.id, x]));
        setItems(key.split(',').map((id) => byId.get(Number(id))).filter((x): x is PfpImage => !!x));
      })
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [key]);
  if (items === null) return <div className="ph-favload" aria-busy="true" />;
  if (!items.length)
    return (
      <div className="ph-grow">
        <p>{empty}</p>
        <Link href="/pfps" className="ph-btn pri">
          {browse}
        </Link>
      </div>
    );
  return <Gallery items={items} labels={labels} banner={items[0]} variant="grid" />;
}

/** Fades in every .ph-rvl element inside it when it scrolls into view. */
export function Reveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = root.querySelectorAll('.ph-rvl');
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.12 }
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return <div ref={ref}>{children}</div>;
}

/** Search box: sends the query to /search. */
export function SearchForm({
  className,
  placeholder,
  button,
  shortcut = false,
  defaultValue,
  label,
}: {
  className: string;
  placeholder: string;
  button?: string;
  shortcut?: boolean;
  defaultValue?: string;
  label: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcut]);
  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const q = input.current?.value.trim();
        if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
      }}
    >
      <span aria-hidden="true">⌕</span>
      <input ref={input} defaultValue={defaultValue} type="search" name="q" placeholder={placeholder} aria-label={label} />
      {shortcut && <span className="ph-kbd" aria-hidden="true">/</span>}
      {button && (
        <button type="submit" className="ph-btn pri">
          {button}
        </button>
      )}
    </form>
  );
}

const LANGS: Record<string, string> = { en: 'EN', pt: 'PT-BR', zh: '简体中文', 'zh-TW': '繁體中文', ja: '日本語', ko: '한국어' };

export function LangSelect({ label }: { label: string }) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <label className="ph-lang">
      <span className="sr-only">{label}</span>
      <select
        value={locale in LANGS ? locale : 'en'}
        onChange={(e) => router.replace(/^\/(pfps|tag)\/./.test(pathname) ? '/pfps' : pathname, { locale: e.target.value })}
      >
        {Object.entries(LANGS).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Segmented sort control. Sorting is wired to data once the gallery API exists. */
export function SortTabs({ options, value, onChange }: { options: string[]; value?: number; onChange?: (i: number) => void }) {
  const [own, setOwn] = useState(0);
  const active = value ?? own;
  const setActive = onChange ?? setOwn;
  return (
    <div className="ph-tabs" role="group">
      {options.map((o, i) => (
        <button key={o} type="button" aria-pressed={i === active} onClick={() => setActive(i)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export type GalleryLabels = {
  all?: string;
  sizes: string;
  get: string;
  close: string;
  how: string;
  size: string;
  download: string;
  set: string;
  similar: string;
  yourName: string;
  sizeOptions: Array<[string, string]>;
  prev?: string;
  next?: string;
  keys?: string;
  edit?: string;
  realSizes?: Array<[string, number]>;
  loadMore: string;
  view?: string;
  fav?: string;
  faved?: string;
};

/** Pixel size per entry of labels.sizeOptions (Discord, Instagram, TikTok, Steam, Square, Original). 0 = original file. */
export const SIZE_PX = [512, 1080, 720, 184, 512, 0];

/**
 * Downloads an image: the original file, or a square PNG resized in the browser
 * (same-origin files, so the canvas is not tainted). Counts the download.
 */
export async function saveImage(img: PfpImage, px: number, sizeName: string) {
  const fire = (href: string, name: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  try {
    if (!px || img.type === 'banner') {
      fire(img.src, `${img.slug}.webp`);
    } else {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.src = img.src;
      await el.decode();
      const c = document.createElement('canvas');
      c.width = c.height = px;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      const side = Math.min(el.naturalWidth, el.naturalHeight);
      ctx.drawImage(el, (el.naturalWidth - side) / 2, (el.naturalHeight - side) / 2, side, side, 0, 0, px, px);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
      if (!blob) throw new Error('canvas');
      const url = URL.createObjectURL(blob);
      fire(url, `${img.slug}-${px}.png`);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  } catch {
    fire(img.src, `${img.slug}.webp`);
  }
  if (!img.sample) {
    const body = JSON.stringify({ id: img.id, size: sizeName, platform: sizeName });
    navigator.sendBeacon?.('/api/pfp/download', new Blob([body], { type: 'application/json' }));
  }
}

/** Size picker + download button for the single image page (and a "both" button for matching pairs). */
export function DownloadBox({ img, partner, labels, both, fmt }: { img: PfpImage; partner?: PfpImage; labels: GalleryLabels; both: string; fmt: string }) {
  const [size, setSize] = useState(0);
  const [busy, setBusy] = useState(false);
  const isBanner = img.type === 'banner';
  const name = labels.sizeOptions[size]?.[0] ?? '';
  const run = async (list: PfpImage[]) => {
    setBusy(true);
    for (const x of list) await saveImage(x, isBanner ? 0 : SIZE_PX[size] ?? 0, name);
    setBusy(false);
  };
  return (
    <div className="ph-dbox">
      {!isBanner && (
        <>
          <div className="ph-lbl">{labels.size}</div>
          <div className="ph-sizes" role="group">
            {labels.sizeOptions.map(([n, hint], i) => (
              <button key={n} type="button" aria-pressed={i === size} onClick={() => setSize(i)}>
                {n}
                <small>{SIZE_PX[i] ? `${SIZE_PX[i]}px` : hint}</small>
              </button>
            ))}
          </div>
        </>
      )}
      <button type="button" className="ph-btn pri full" style={{ marginTop: 14 }} disabled={busy} onClick={() => run([img])}>
        ⬇ {labels.download}
      </button>
      {partner && (
        <button type="button" className="ph-btn full" style={{ marginTop: 10 }} disabled={busy} onClick={() => run([img, partner])}>
          {both}
        </button>
      )}
      <p className="ph-dfmt">{isBanner ? 'WebP' : SIZE_PX[size] ? fmt : 'WebP · 1024px'}</p>
    </div>
  );
}

const fmtK = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

/**
 * Tile grid; a tile opens the image in a lightbox (single images have no indexable page).
 * variant 'home' = homepage grid, 'grid' = 6-col category grid with feature tiles and
 * inserted cards, 'banner' = 3-col banner grid.
 */
export function Gallery({
  items,
  labels,
  pageSize,
  feature = false,
  banner,
  variant = 'home',
  inserts = [],
  total,
  empty,
}: {
  items: PfpImage[];
  labels: GalleryLabels;
  pageSize?: number;
  feature?: boolean;
  banner: PfpImage;
  variant?: 'home' | 'grid' | 'banner';
  inserts?: Array<{ at: number; node: React.ReactNode }>;
  total?: number;
  empty?: React.ReactNode;
}) {
  const [page, setPage] = useState(1);
  const visible = pageSize ? items.slice(0, page * pageSize) : items;
  const [open, setOpen] = useState<number | null>(null);
  const [size, setSize] = useState(0);
  const locale = useLocale();
  const close = useCallback(() => setOpen(null), []);
  const current = open === null ? null : items[open];
  const touchX = useRef<number | null>(null);
  const step = useCallback((d: number) => setOpen((o) => (o === null ? o : (o + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, close, step]);

  const isGrid = variant !== 'home';
  const tiles: React.ReactNode[] = [];
  visible.forEach((img, i) => {
    inserts
      .filter((x) => x.at === i)
      .forEach((x, k) => tiles.push(<React.Fragment key={`ins-${i}-${k}`}>{x.node}</React.Fragment>));
    const f2 = variant === 'grid' && (i === 0 || i === 9);
    const big = (feature && i === 0) || f2;
    tiles.push(
      <Link
        key={img.id}
        href={`/pfp/${img.slug}`}
        className={`ph-t${f2 ? ' f2' : ''}`}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          setSize(0);
          setOpen(i);
        }}
        aria-label={img.alt}
      >
        {img.badge && <span className={`ph-bdg${img.badge === 'hot' ? ' hot' : ''}`}>{img.badge}</span>}
        {!img.sample && labels.fav && <FavButton id={img.id} label={labels.fav} done={labels.faved ?? labels.fav} inline />}
        <Pic
          img={img}
          sizes={variant === 'banner' ? '(max-width:960px) 100vw, 420px' : big ? '(max-width:960px) 100vw, 430px' : '(max-width:960px) 50vw, 210px'}
        />
        {isGrid && (
          <span className="ph-meta" aria-hidden="true">
            <span>{cardTitle(img, locale)}</span>
            <span>⬇ {fmtK(img.downloads)}</span>
          </span>
        )}
        <span className="ph-ov">
          <span className="ph-tp">
            <span className="ph-cp">
              <Pic img={img} sizes="40px" decorative />
            </span>
          </span>
          <span className="ph-bt">
            <span>{labels.sizes}</span>
            <span className="d">⬇ {labels.get}</span>
          </span>
        </span>
      </Link>
    );
  });
  inserts
    .filter((x) => x.at >= items.length)
    .forEach((x, k) => tiles.push(<React.Fragment key={`ins-end-${k}`}>{x.node}</React.Fragment>));

  const realSizes = labels.realSizes ?? [
    ['Profile', 56],
    ['Chat', 40],
    ['List', 32],
    ['Mention', 20],
  ];

  return (
    <>
      {items.length === 0 && empty}
      <div className={variant === 'home' ? `ph-gal${feature ? ' feature' : ''}` : `ph-cgrid${variant === 'banner' ? ' banner' : ''}`}>{tiles}</div>

      {visible.length < items.length && (
        <div className="ph-gallery-more">
          <button type="button" className="ph-btn" onClick={() => setPage((n) => n + 1)}>
            {labels.loadMore} ({items.length - visible.length})
          </button>
        </div>
      )}

      {current && open !== null && (
        <div className="ph-lbx" role="dialog" aria-modal="true" aria-label={current.alt} onClick={(e) => e.target === e.currentTarget && close()}>
          <div className="ph-lbc">
            <button type="button" className="ph-x" onClick={close} aria-label={labels.close}>
              ×
            </button>
            <div
              className={`ph-big-img ph-lim${current.type === 'banner' ? ' wide' : ''}`}
              onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
              onTouchEnd={(e) => {
                const x0 = touchX.current;
                touchX.current = null;
                const x1 = e.changedTouches[0]?.clientX;
                if (x0 == null || x1 == null || Math.abs(x1 - x0) < 50 || items.length < 2) return;
                step(x1 < x0 ? 1 : -1);
              }}
            >
              <Pic img={current} sizes="(max-width:960px) 100vw, 560px" />
              {items.length > 1 && (
                <>
                  <button type="button" className="ph-lnav p" onClick={() => step(-1)} aria-label={labels.prev ?? 'Previous'}>
                    ‹
                  </button>
                  <button type="button" className="ph-lnav n" onClick={() => step(1)} aria-label={labels.next ?? 'Next'}>
                    ›
                  </button>
                </>
              )}
              <span className="ph-lcnt">
                {open + 1} / {total ?? items.length}
              </span>
              <span className="ph-lkeys">{labels.keys ?? '← → to browse · Esc to close'}</span>
            </div>
            <div className="ph-lbr">
              <h3>{locale === 'en' ? current.alt : cardTitle(current, locale)}</h3>
              <div className="ph-chips">
                {current.tags.map((t) => (
                  <span key={t} className="ph-chip">
                    {tagWord(t, locale)}
                  </span>
                ))}
              </div>
              <div className="ph-dprev">
                <div className="ph-bn">
                  <Pic img={banner} sizes="460px" decorative />
                </div>
                <div className="ph-r">
                  <span className="ph-av" style={{ width: 76, height: 76 }}>
                    <Pic img={current} sizes="76px" decorative />
                  </span>
                  <div>
                    <b>{labels.yourName}</b>
                    <small>{labels.how}</small>
                  </div>
                </div>
              </div>
              <div className="ph-dsz" aria-hidden="true">
                {realSizes.map(([name, px]) => (
                  <div key={name}>
                    <span style={{ width: px, height: px }}>
                      <Pic img={current} sizes={`${px * 2}px`} decorative />
                    </span>
                    {name}
                  </div>
                ))}
              </div>
              <div className="ph-lbl">{labels.size}</div>
              <div className="ph-sizes" role="group">
                {labels.sizeOptions.map(([name, hint], i) => (
                  <button key={name} type="button" aria-pressed={i === size} onClick={() => setSize(i)}>
                    {name}
                    <small>{SIZE_PX[i] ? `${SIZE_PX[i]}px` : hint}</small>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="ph-btn pri full"
                style={{ marginTop: 14 }}
                onClick={() => saveImage(current, SIZE_PX[size] ?? 0, labels.sizeOptions[size]?.[0] ?? '')}
              >
                ⬇ {labels.download}
              </button>
              {!current.sample && labels.fav && (
                <div style={{ marginTop: 10 }}>
                  <FavButton id={current.id} label={labels.fav} done={labels.faved ?? labels.fav} text />
                </div>
              )}
              {!current.sample && labels.view && (
                <Link className="ph-dview" href={`/pfp/${current.slug}`}>
                  {labels.view}
                </Link>
              )}
              <div className="ph-lbl">{labels.set}</div>
              <div className="ph-setrow">
                <span style={{ width: 160 }}>
                  <Pic img={banner} sizes="160px" decorative />
                </span>
                <span style={{ width: 64, borderRadius: 18 }}>
                  <Pic img={current} sizes="64px" decorative />
                </span>
              </div>
              <div className="ph-lbtns">
                <Link className="ph-btn" href={`/ai-pfp-generator?prompt=${encodeURIComponent(current.alt)}`}>
                  ✦ {labels.similar}
                </Link>
                <Link className="ph-btn" href={`/discord-pfp-maker?img=${encodeURIComponent(current.src)}`}>
                  ◯ {labels.edit ?? 'Edit in Maker'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Swatch color per color tag. */
const COLOR_HEX: Record<string, string> = {
  pink: '#ff7ac8',
  purple: '#9b5cff',
  blue: '#4d8dff',
  red: '#ff4d5e',
  orange: '#ff9440',
  yellow: '#ffd24d',
  green: '#3ccf7a',
  white: '#f3f0ea',
  black: '#18141f',
  multicolor: 'conic-gradient(#ff7ac8,#ffd24d,#3ccf7a,#4d8dff,#9b5cff,#ff7ac8)',
};

/** Chip filter + gallery for category / tag pages. Linked chips go to their own indexable page. */
export function FilterGallery({
  chips,
  items,
  labels,
  banner,
  inserts,
  total,
  sticky = false,
  linkedChips,
  sortLabels,
  resultLabel,
  emptyText,
  colors,
  variant = 'grid',
}: {
  chips: Array<{ name: string; count: number }>;
  linkedChips: React.ReactNode;
  items: PfpImage[];
  labels: GalleryLabels;
  banner: PfpImage;
  inserts?: Array<{ at: number; node: React.ReactNode }>;
  total: number;
  sticky?: boolean;
  sortLabels: string[];
  resultLabel: React.ReactNode;
  emptyText: string;
  colors?: boolean;
  variant?: 'grid' | 'banner';
}) {
  const locale = useLocale();
  const [chip, setChip] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [sort, setSort] = useState(0);
  // only colors that exist in this gallery, most common first
  const palette = colors
    ? Object.entries(
        items.reduce<Record<string, number>>((m, img) => {
          if (img.color && COLOR_HEX[img.color]) m[img.color] = (m[img.color] ?? 0) + 1;
          return m;
        }, {})
      ).sort((a, b) => b[1] - a[1])
    : [];
  const filtered = items.filter(
    (img) =>
      (!chip || chipMatches(img, chip)) &&
      (!color || img.color === color)
  );
  // 0 = trending (server order), 1 = most downloaded, 2 = newest
  const shown =
    sort === 1
      ? [...filtered].sort((a, b) => b.downloads - a.downloads || (b.at ?? 0) - (a.at ?? 0))
      : sort === 2
        ? [...filtered].sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || b.id - a.id)
        : filtered;
  const narrowed = !!chip || !!color;
  // real counts; chips with nothing to show are hidden
  const chipCounts = chips.map((c) => ({ name: c.name, count: items.filter((img) => chipMatches(img, c.name)).length })).filter((c) => c.count > 0);
  const bar = (
    <div className={sticky ? 'ph-fbar' : ''}>
      <div className={`${sticky ? 'ph-wrap ' : ''}ph-fbi`}>
        <div className="ph-fchips" role="group" aria-label="Filter">
          <button type="button" className="ph-chip" aria-pressed={chip === null} onClick={() => setChip(null)}>
            {labels.all ?? 'All'} <small>{total}</small>
          </button>
          {chipCounts.map((c) => (
            <button key={c.name} type="button" className="ph-chip" aria-pressed={chip === c.name} onClick={() => setChip(chip === c.name ? null : c.name)}>
              {c.name} <small>{c.count}</small>
            </button>
          ))}
          {linkedChips}
        </div>
        <div className="ph-fright">
          {palette.length > 1 && (
            <div className="ph-sw" role="group" aria-label={colorLabel(locale)}>
              {palette.map(([key, n]) => {
                const label = `${colorName(key, locale)} · ${n}`;
                return (
                  <button
                    key={key}
                    type="button"
                    className={key === 'black' || key === 'white' ? `edge ${key}` : undefined}
                    style={{ background: COLOR_HEX[key] }}
                    aria-label={label}
                    title={label}
                    aria-pressed={color === key}
                    onClick={() => setColor(color === key ? null : key)}
                  />
                );
              })}
              {color && (
                <button type="button" className="ph-swx" aria-label="×" title="×" onClick={() => setColor(null)}>
                  ×
                </button>
              )}
            </div>
          )}
          <SortTabs options={sortLabels} value={sort} onChange={setSort} />
        </div>
      </div>
    </div>
  );
  return (
    <>
      {bar}
      <div className={sticky ? 'ph-wrap' : ''}>
        <div className="ph-rsl">
          <span>
            {narrowed ? (
              <h2>
                {color && <i className="ph-swdot" style={{ background: COLOR_HEX[color] }} />}
                {shownText(shown.length, locale)}
              </h2>
            ) : (
              resultLabel
            )}
          </span>
        </div>
        <Gallery
          key={JSON.stringify([chip, color, sort])}
          pageSize={60}
          items={shown}
          labels={labels}
          banner={banner}
          variant={variant}
          inserts={variant === 'banner' || narrowed || sort !== 0 ? [] : inserts}
          total={narrowed ? shown.length : total}
          empty={<p className="ph-muted">{emptyText}</p>}
        />
      </div>
    </>
  );
}
