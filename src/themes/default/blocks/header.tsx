'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { shotExamples } from '@/config/apparel-examples';
import { Link, usePathname } from '@/core/i18n/navigation';
import { BrandLogo } from '@/shared/blocks/common/brand-logo';
import { LocaleSelector } from '@/shared/blocks/common/locale-selector';
import { SignUser } from '@/shared/blocks/sign/sign-user';
import { cn } from '@/shared/lib/utils';
import { NavItem } from '@/shared/types/blocks/common';
import { Header as HeaderType } from '@/shared/types/blocks/landing';
import { FillImage } from './site/fill-image';

// thumbnails for the "all examples" tile in the tools panel
const mosaic = shotExamples(['G3', 'G6', 'F2', 'F5']);

function findByUrl(items: NavItem[], url: string): NavItem | undefined {
  for (const item of items) {
    if (item.url === url) return item;
    const found = item.children && findByUrl(item.children, url);
    if (found) return found;
  }
  return undefined;
}

/** Phone menu groups: the loose links (the tools) first, untitled, then
 * each titled group */
function mobileGroups(children: NavItem[]): NavItem[] {
  const loose = children.filter((c) => !c.children);
  const groups = children.filter((c) => c.children);
  return loose.length ? [{ title: '', children: loose }, ...groups] : groups;
}

function isActive(item: NavItem, pathname: string): boolean {
  if (item.url && item.url === pathname) return true;
  return !!item.children?.some((child) => isActive(child, pathname));
}

/** Tools panel: the two tools as cards, the task pages as a "start by
 * task" list, then a tile for all examples */
function ToolsPanel({ item, examples }: { item: NavItem; examples?: NavItem }) {
  const t = useTranslations('landing.nav');
  const tools = item.children?.filter((c) => !c.children) || [];
  const tasks = item.children?.find((c) => c.children);
  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="flex flex-col gap-2 lg:col-span-5">
        {tools.map((tool) => (
          <Link
            key={tool.url}
            href={tool.url || ''}
            className="group hover:bg-bg-sub -m-1 flex gap-5 rounded-2xl p-4"
          >
            {tool.image?.src && (
              <span className="bg-bg-sub zoom-frame relative size-24 shrink-0 overflow-hidden rounded-xl">
                <FillImage
                  src={tool.image.src}
                  alt=""
                  sizes="96px"
                  className="object-cover"
                />
              </span>
            )}
            <span className="flex flex-col justify-center">
              <span className="text-text flex items-center gap-2 font-semibold">
                {tool.title}
                <ArrowRight
                  aria-hidden
                  strokeWidth={1.75}
                  className="btn-arrow size-4"
                />
              </span>
              <span className="text-text-sub mt-1.5 text-sm leading-snug">
                {tool.description}
              </span>
            </span>
          </Link>
        ))}
      </div>
      {tasks?.children?.length ? (
        <div className="lg:col-span-4">
          <p className="eyebrow">{tasks.title}</p>
          <ul className="mt-3">
            {tasks.children.map((task) => (
              <li key={task.url}>
                <Link
                  href={task.url || ''}
                  className="text-text hover:bg-bg-sub -mx-2 flex items-center gap-3 rounded-lg p-2 text-[0.9375rem] leading-snug"
                >
                  {task.image?.src && (
                    <span className="bg-bg-sub relative size-9 shrink-0 overflow-hidden rounded-md">
                      <FillImage
                        src={task.image.src}
                        alt=""
                        sizes="36px"
                        className="object-cover"
                      />
                    </span>
                  )}
                  {task.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {examples && (
        <Link
          href={examples.url || ''}
          className="group border-line hover:border-line-strong flex flex-col justify-between gap-5 self-start rounded-2xl border p-4 lg:col-span-3"
        >
          <span className="grid aspect-square w-full max-w-56 grid-cols-2 gap-0.5 overflow-hidden rounded-xl">
            {mosaic.map((e) => (
              <span key={e.id} className="bg-bg-sub relative">
                <FillImage
                  src={e.after!}
                  alt=""
                  sizes="96px"
                  className="object-cover"
                />
              </span>
            ))}
          </span>
          <span className="text-text flex items-center gap-2 font-semibold">
            {t('all_examples')}
            <ArrowRight
              aria-hidden
              strokeWidth={1.75}
              className="btn-arrow size-4"
            />
          </span>
        </Link>
      )}
    </div>
  );
}

/** Use cases panel: by photo problem, by platform, and the hub link */
function GroupsPanel({ item }: { item: NavItem }) {
  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {item.children?.map((group) => (
        <div
          key={group.title}
          className={
            item.children!.length === 1 ? 'lg:col-span-5' : 'lg:col-span-4'
          }
        >
          <p className="eyebrow">{group.title}</p>
          <ul
            className={cn(
              'mt-4 space-y-1',
              item.children!.length === 1 &&
                'grid grid-cols-2 gap-x-8 space-y-0'
            )}
          >
            {group.children?.map((link) => (
              <li key={link.url}>
                <Link
                  href={link.url || ''}
                  className="text-text hover:bg-bg-sub -mx-3 block rounded-lg px-3 py-2 text-[0.9375rem] leading-snug"
                >
                  {link.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {item.url && (
        <Link
          href={item.url}
          className="group bg-night text-night-text flex flex-col justify-between rounded-2xl p-6 lg:col-span-4 lg:col-start-9"
        >
          <span className="display-sm text-night-text">{item.title}</span>
          <span aria-hidden className="mt-6 flex gap-1.5">
            {mosaic.map((e) => (
              <span
                key={e.id}
                className="bg-night-line relative size-14 overflow-hidden rounded-lg"
              >
                <FillImage
                  src={e.before!}
                  alt=""
                  sizes="56px"
                  className="object-cover"
                />
              </span>
            ))}
          </span>
          <span className="mt-6 flex items-center gap-2 font-semibold">
            {item.description}
            <ArrowRight
              aria-hidden
              strokeWidth={1.75}
              className="btn-arrow size-4"
            />
          </span>
        </Link>
      )}
    </div>
  );
}

/** Logo, the main menu with its panels, language and the sign-in button */
export function Header({ header }: { header: HeaderType }) {
  const t = useTranslations('landing');
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const items = header.nav?.items || [];
  // the examples tile in the Tools panel, wherever the menu files it
  const examples = findByUrl(items, '/examples');
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // hairline and frosted background only once the page has scrolled
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // close menus on navigation
  useEffect(() => {
    setOpen(false);
    setPanel(null);
  }, [pathname]);

  // lock the page behind the phone menu; Escape closes everything
  useEffect(() => {
    if (!open && panel === null) return;
    const prev = document.body.style.overflow;
    if (open) document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPanel(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, panel]);

  // panels open on hover with a short grace period, and on click
  const hoverOpen = useCallback((i: number) => {
    clearTimeout(closeTimer.current);
    setPanel(i);
  }, []);
  const hoverClose = useCallback(() => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPanel(null), 160);
  }, []);

  const current = panel !== null ? items[panel] : null;
  // a page can sit in two menus (Etsy is a task and a platform): only
  // the first one is marked
  const activeIndex = items.findIndex((item) => isActive(item, pathname));

  return (
    <>
      <a
        href="#main"
        className="btn btn-ink fixed top-3 left-3 z-[60] -translate-y-20 focus:translate-y-0"
      >
        {t('skip')}
      </a>
      <header
        onMouseLeave={hoverClose}
        className={cn(
          'sticky top-0 z-40 border-b',
          scrolled || open || current
            ? 'border-line bg-bg/90 backdrop-blur-xl backdrop-saturate-150'
            : 'bg-bg border-transparent'
        )}
      >
        <div className="shell flex h-16 items-center gap-2 sm:gap-8 md:h-[72px]">
          {header.brand && (
            <BrandLogo
              brand={{
                ...header.brand,
                // Let the full wordmark wrap on narrow phones without
                // pushing sign-in or the menu off screen.
                className:
                  'min-w-0 sm:shrink-0 [&_img]:shrink-0 [&_span]:min-w-0 [&_span]:text-[0.9375rem] [&_span]:leading-tight [&_span]:font-semibold [&_span]:tracking-tight sm:[&_span]:text-lg',
              }}
            />
          )}

          <nav aria-label="Main" className="hidden flex-1 lg:block">
            <ul className="flex items-center gap-1">
              {items.map((item, i) => {
                const active = i === activeIndex;
                const cls = cn(
                  'group relative flex items-center gap-1 px-3 py-2 text-sm font-medium',
                  active || panel === i
                    ? 'text-text'
                    : 'text-text-sub hover:text-text'
                );
                const underline = (
                  <span
                    aria-hidden
                    className={cn(
                      'bg-text absolute inset-x-3 -bottom-px h-px origin-left transition-transform duration-300 ease-(--ease)',
                      active
                        ? 'scale-x-100'
                        : 'scale-x-0 group-hover:scale-x-100'
                    )}
                  />
                );
                return (
                  <li
                    key={item.title}
                    onMouseEnter={() =>
                      item.children ? hoverOpen(i) : hoverClose()
                    }
                  >
                    {item.children ? (
                      <button
                        type="button"
                        aria-expanded={panel === i}
                        aria-controls="nav-panel"
                        onClick={() => setPanel(panel === i ? null : i)}
                        className={cls}
                      >
                        {item.title}
                        <ChevronDown
                          aria-hidden
                          strokeWidth={1.75}
                          className={cn(
                            'size-3.5 transition-transform duration-300 ease-(--ease)',
                            panel === i && 'rotate-180'
                          )}
                        />
                        {underline}
                      </button>
                    ) : (
                      <Link
                        href={item.url || ''}
                        aria-current={
                          pathname === item.url ? 'page' : undefined
                        }
                        className={cls}
                      >
                        {item.title}
                        {underline}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
            {header.show_locale && <LocaleSelector type="pill" />}
            {header.show_sign && <SignUser userNav={header.user_nav} />}
            <button
              type="button"
              aria-label={open ? t('menu_close') : t('menu_open')}
              aria-expanded={open}
              aria-controls="mobile-nav"
              onClick={() => setOpen((v) => !v)}
              className="press text-text relative -mr-1.5 flex size-11 shrink-0 items-center justify-center rounded-full lg:hidden"
            >
              {/* two lines that turn into a cross */}
              <span
                aria-hidden
                className={cn(
                  'bg-text absolute h-[1.5px] w-5 transition-transform duration-300 ease-(--ease)',
                  open ? 'rotate-45' : '-translate-y-[4px]'
                )}
              />
              <span
                aria-hidden
                className={cn(
                  'bg-text absolute h-[1.5px] w-5 transition-transform duration-300 ease-(--ease)',
                  open ? '-rotate-45' : 'translate-y-[4px]'
                )}
              />
            </button>
          </div>
        </div>

        {/* desktop panel under the bar */}
        <div
          id="nav-panel"
          hidden={!current}
          onMouseEnter={() => clearTimeout(closeTimer.current)}
          className="border-line bg-bg absolute inset-x-0 top-full hidden border-b shadow-lg lg:block"
        >
          {current && (
            <div key={panel} className="shell fade-in py-8">
              {current.children?.every((c) => c.children) ? (
                <GroupsPanel item={current} />
              ) : (
                <ToolsPanel item={current} examples={examples} />
              )}
            </div>
          )}
        </div>
      </header>

      {/* scrim behind the desktop panel */}
      {current && (
        <div
          aria-hidden
          onClick={() => setPanel(null)}
          className="bg-text/10 fade-in fixed inset-0 z-30 hidden lg:block"
        />
      )}

      {/* phone and tablet menu: full screen, grouped links */}
      <div
        id="mobile-nav"
        hidden={!open}
        className="bg-bg fixed inset-x-0 top-16 bottom-0 z-30 overflow-y-auto md:top-[72px] lg:hidden"
      >
        <nav aria-label="Mobile" className="shell pt-4 pb-16">
          <ul>
            {items.map((item, i) => (
              <li
                key={item.title}
                className="border-line fade-in border-b"
                style={{ animationDelay: `${40 + i * 40}ms` }}
              >
                {item.children ? (
                  <details className="group/m" open={i === activeIndex}>
                    <summary className="display-sm flex cursor-pointer list-none items-center justify-between py-5 [&::-webkit-details-marker]:hidden">
                      {item.title}
                      <ChevronDown
                        aria-hidden
                        strokeWidth={1.25}
                        className="text-text-sub size-6 transition-transform duration-300 ease-(--ease) group-open/m:rotate-180"
                      />
                    </summary>
                    <div className="space-y-6 pb-6">
                      {mobileGroups(item.children).map((group) => (
                        <div key={group.title || 'links'}>
                          {group.title && (
                            <p className="eyebrow mb-2">{group.title}</p>
                          )}
                          <ul>
                            {group.children?.map((link) => (
                              <li key={link.url}>
                                <Link
                                  href={link.url || ''}
                                  onClick={() => setOpen(false)}
                                  className="text-text flex items-center justify-between py-2.5 text-base"
                                >
                                  {link.title}
                                  <ArrowUpRight
                                    aria-hidden
                                    strokeWidth={1.25}
                                    className="text-text-sub size-4"
                                  />
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      {item.url && (
                        <Link
                          href={item.url}
                          onClick={() => setOpen(false)}
                          className="link-u inline-block"
                        >
                          {item.description || item.title}
                        </Link>
                      )}
                    </div>
                  </details>
                ) : (
                  <Link
                    href={item.url || ''}
                    onClick={() => setOpen(false)}
                    aria-current={pathname === item.url ? 'page' : undefined}
                    className="display-sm flex items-center justify-between py-5"
                  >
                    {item.title}
                    <ArrowUpRight
                      aria-hidden
                      strokeWidth={1.25}
                      className="text-text-sub size-6"
                    />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
