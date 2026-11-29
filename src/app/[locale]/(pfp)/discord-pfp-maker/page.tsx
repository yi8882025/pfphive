import { setRequestLocale } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { pageById, pageHref } from '@/shared/pfp/content';
import { bannerImage, getPageImages, makerLibrary } from '@/shared/pfp/data';
import { Breadcrumbs, countLabel, FaqSection, faqLd, JsonLd } from '@/shared/pfp/Inner';
import { Maker } from '@/shared/pfp/Maker';
import { siteFor } from '@/shared/pfp/site';
import { MAKER_PAGE, toolLocale } from '@/shared/pfp/tool-copy';
import { ProseText, toolBreadcrumbLd, toolMetadata, toolUrl } from '@/shared/pfp/tool-meta';
import { uiFor } from '@/shared/pfp/ui';

type Props = { params: Promise<{ locale: string }> };

const PATH = '/discord-pfp-maker';

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return toolMetadata(PATH, MAKER_PAGE[toolLocale(locale)], locale, '/assets/cyberpunk.webp');
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = MAKER_PAGE[toolLocale(locale)];
  const site = siteFor(locale);
  const ui = uiFor(locale);
  const [others, library] = await Promise.all([getPageImages('anime', 'pfp', 4), makerLibrary()]);
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: c.name,
        url: toolUrl(PATH, locale),
        inLanguage: toolLocale(locale),
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Any (web browser)',
        description: c.description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'HowTo',
        name: `${c.how[0]} ${c.how[1]}`,
        step: c.steps.map(([name, text], i) => ({ '@type': 'HowToStep', position: i + 1, name, text })),
      },
      toolBreadcrumbLd(c, PATH, locale),
      faqLd(c.faq),
    ],
  };
  const galleries = site.own ? site.categories.slice(0, 6) : ['anime', 'aesthetic', 'dark-anime-pfp', 'matching', 'invisible-pfp', 'banners'].map((id) => pageById[id]);
  return (
    <>
      <JsonLd data={ld} />
      <div className="ph-wrap">
        <Breadcrumbs trail={[{ name: c.home, path: '/' }, { name: c.name }]} />
        <div className="ph-mkhead">
          <div>
            <h1 className="ph-ih1 ph-mkh1">
              {c.h1[0]} <span className="ph-gt">{c.h1[1]}</span>
            </h1>
            <p className="ph-ilead" style={{ marginTop: 8 }}>
              {c.lead}
            </p>
          </div>
          <div className="ph-mkpills">
            {c.pills.map((p) => (
              <span key={p} className="ph-pill">
                {p}
              </span>
            ))}
          </div>
        </div>
        <Maker library={library} banner={bannerImage()} others={others} />

        <section className="ph-sec ph-guide" aria-labelledby="ph-how">
          <div className="ph-gart">
            <span className="ph-kick" style={{ paddingLeft: 14 }}>
              {c.kick}
            </span>
            <h2 id="ph-how">
              {c.how[0]} <span className="ph-gt">{c.how[1]}</span>
            </h2>
            <ol className="ph-steps4 ph-steps2">
              {c.steps.map(([name, text], i) => (
                <li key={name} className="ph-st4" style={{ padding: '6px 14px 18px' }}>
                  <h3>
                    <em>{i + 1}</em> {name}
                  </h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
            <div className="ph-prose" style={{ marginTop: 22 }}>
              <ProseText prose={c.prose} locale={locale} />
            </div>
          </div>
          <nav className="ph-accs" aria-labelledby="ph-start">
            <h2 id="ph-start">{c.navH2}</h2>
            <p>{c.navP}</p>
            {galleries.map((g) => (
              <Link key={g.id} href={pageHref(g)} className="ph-acc">
                <span>
                  <b>{g.anchor}</b>
                  <small>{countLabel(g, ui)}</small>
                </span>
                <span className="ph-arr" aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </nav>
        </section>
        <FaqSection faq={c.faq} label={c.faqLabel} word={c.faqWord} />
      </div>
    </>
  );
}
