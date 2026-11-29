import { getTranslations } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';

import { AccountButton } from './AccountButton';
import { FavLink, LangSelect, MobileNav, SearchForm, TabBar } from './client';
import { getUi } from './ui';
import { localeNames, locales } from '@/config/locale';

import { pageById, pageHref } from './content';
import { getSite } from './site';
import { legalLabel } from './LegalPage';

export const routes = {
  home: '/',
  pfps: '/pfps',
  banners: '/banners',
  matching: '/pfps/matching',
  maker: '/discord-pfp-maker',
  // the standalone /ai-pfp-generator page comes later (spec §6); until then the maker's AI tab
  ai: '/ai-pfp-generator',
  invisible: '/tag/invisible-pfp',
  sets: '/banners',
  category: (slug: string) => `/pfps/${slug}`,
  tag: (slug: string) => `/tag/${slug}`,
};

export function LogoMark() {
  return (
    <span className="ph-hx" aria-hidden="true">
      P
    </span>
  );
}

export async function Header() {
  const [t, site, ui] = await Promise.all([getTranslations('pfp'), getSite(), getUi()]);
  return (
    <>
    <header className="ph-head">
      <div className="ph-wrap">
        <Link href="/" className="ph-logo" aria-label="PFPHive home">
          <LogoMark />
          PFPHive
        </Link>
        <nav className="ph-nav" aria-label="Main">
          <Link href={routes.pfps}>{t('nav_pfps')}</Link>
          {site.byId.banners && <Link href={routes.banners}>{t('nav_banners')}</Link>}
          <Link href={routes.matching}>{t('nav_matching')}</Link>
          <Link href={routes.maker}>{t('nav_maker')}</Link>
          <Link href={routes.ai}>
            {t('nav_ai')}
            <span className="ph-beta">{t('beta')}</span>
          </Link>
        </nav>
        <SearchForm className="ph-hs" placeholder={t('search_short')} label={t('search_short')} shortcut />
        <div className="ph-hact">
          <Link href="/random" className="ph-hico" aria-label={ui.rndTitle} title={ui.rndTitle} prefetch={false}>
            🎲
          </Link>
          <FavLink label={ui.favNav} />
          <LangSelect label={t('language')} />
          <AccountButton signInLabel={t('sign_in')} />
        </div>
        <div className="ph-hmob">
          <Link href="/search" className="ph-hico" aria-label={ui.searchShort} title={ui.searchShort}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </Link>
          <MobileNav
            label={ui.menu}
            closeLabel="×"
            main={[
              [ui.home, '/'],
              [t('nav_pfps'), routes.pfps],
              [t('nav_matching'), routes.matching],
              ...(site.byId.banners ? ([[t('nav_banners'), routes.banners]] as Array<[string, string]>) : []),
              [ui.favNav, '/favorites'],
              [`🎲 ${ui.rndShort}`, '/random'],
            ]}
            catsLabel={ui.mBrowse}
            cats={site.categories.slice(0, 12).map((p) => [p.anchor, pageHref(p)] as [string, string])}
            toolsLabel={ui.mTools}
            tools={[
              [t('nav_maker'), routes.maker],
              [t('nav_ai'), routes.ai],
            ]}
          >
            <LangSelect label={t('language')} />
            <AccountButton signInLabel={t('sign_in')} />
          </MobileNav>
        </div>
      </div>
    </header>
    <TabBar
      items={[
        { href: '/', label: ui.home, icon: '⌂' },
        { href: routes.pfps, label: t('nav_pfps'), icon: '▦' },
        { href: routes.matching, label: t('nav_matching'), icon: '♥' },
        { href: '/random', label: ui.rndShort, icon: '🎲' },
        { href: '/favorites', label: ui.favNav, icon: '♡', fav: true },
      ]}
    />
    </>
  );
}

export async function Footer() {
  const [t, site] = await Promise.all([getTranslations('pfp'), getSite()]);
  const link = (p: { anchor: string } & Parameters<typeof pageHref>[0]) => [p.anchor, pageHref(p)] as [string, string];
  const cats = site.categories;
  const cols: Array<[string, Array<[string, string]>]> = [
    [t('footer_pfps'), cats.slice(0, 6).map(link)],
    site.own
      ? [t('popular').replace(/[:：]\s*$/, ''), cats.slice(6, 11).map(link)]
      : ['Popular', ['dark-anime-pfp', 'aesthetic-anime-pfp', 'pink-anime-pfp', 'matching-anime-pfp', 'anime-dp'].map((id) => link(pageById[id]))],
    ...(site.byId.banners
      ? ([
          [
            t('footer_banners'),
            [
              [site.own ? site.byId.banners.anchor : t('f_discord_banners'), routes.banners],
              [t('f_sets'), routes.sets],
            ],
          ],
        ] as Array<[string, Array<[string, string]>]>)
      : []),
    [
      t('footer_tools'),
      [
        [t('f_maker'), routes.maker],
        [t('f_ai'), routes.ai],
        ...(site.own ? [] : ([[t('f_invisible'), routes.invisible]] as Array<[string, string]>)),
        [{ zh: '价格', 'zh-TW': '價格', ja: '料金', ko: '요금', pt: 'Preços' }[site.locale] ?? 'Pricing', '/pricing'],
      ],
    ],
    [
      t('footer_site'),
      [
        [t('f_about'), '/about'],
        [legalLabel('/dmca', site.locale), '/dmca'],
        [t('f_privacy'), '/privacy-policy'],
        [t('f_terms'), '/terms-of-service'],
        [legalLabel('/refund-policy', site.locale), '/refund-policy'],
      ],
    ],
  ];
  return (
    <footer className="ph-foot">
      <div className="ph-wrap">
        <div className="ph-fg">
          <div>
            <Link href="/" className="ph-logo">
              <LogoMark />
              PFPHive
            </Link>
            <p style={{ marginTop: 14, maxWidth: 260 }}>{t('footer_note')}</p>
          </div>
          {cols.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h5>{title}</h5>
              <ul>
                {links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href}>{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="ph-big" aria-hidden="true">
          PFPHIVE
        </div>
        <p className="ph-copy">© 2026 PFPHive · {locales.map((l) => localeNames[l]).join(' · ')}</p>
      </div>
    </footer>
  );
}
