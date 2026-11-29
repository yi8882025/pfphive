import { HomeShowcase } from '../blocks/site/home-showcase';
import {
  ExampleActions,
  DetailEvidenceBlock,
} from '../blocks/site/conversion-blocks';
import { TrialText } from '../blocks/site/trial-text';
import { ClientMessages } from '@/shared/blocks/common/client-messages';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';

import { heroExampleIds, shotExamples } from '@/config/apparel-examples';
import type { UseCase, KeywordPageContent } from '@/config/keyword-pages';
import { Link } from '@/core/i18n/navigation';
import { SmartIcon } from '@/shared/blocks/common/smart-icon';

import { ExamplePair } from '../blocks/site/example-pair';
import { RecolorPageContent, RecolorPair } from './recolor-page';
import { OnModelCover } from './onmodel-page';
import { FaqItem, FaqList } from '../blocks/site/faq-list';
import { GarmentIllustration } from '../blocks/site/garment-illustration';
import {
  Arrow,
  ExampleRail,
  pad,
  Section,
  SectionHead,
  SplitText,
  Steps,
  TrustStrip,
} from '../blocks/site/section';
import { UseCaseCard } from '../blocks/site/use-case-card';
import { HeroCompare } from '../blocks/site/hero-compare';

interface HomeContent {
  entity_definition: string;
  overview?: KeywordPageContent['overview'];
  hero: {
    title: string;
    lines?: string[];
    subtitle: string;
    cta: string;
    secondary: string;
  };
  tools: {
    title: string;
    items: {
      title: string;
      body: string;
      anchor: string;
      url: string;
      // a shot example id, or a recolor example id (recolor-examples.ts)
      example?: string;
      recolor?: string;
      // an on-model example id (onmodel-examples.ts)
      onmodel?: string;
      icon: string;
    }[];
  };
  // what the ghost mannequin effect is, in three sentences under the tools
  // heading (English home); the full explanation lives on /ghost-mannequin
  effect?: {
    body: string;
    link: { label: string; url: string };
  };
  examples: { title: string; intro: string; ids: string[] };
  how: { title: string; steps: { title: string; description: string }[] };
  sellers: {
    title: string;
    items: { title: string; description: string; icon: string }[];
  };
  limits: { title: string; paragraphs: string[] };
  pricing: {
    title: string;
    items: string[];
    link: string;
    trial_fallback?: string;
  };
  faq: { title: string; items: FaqItem[] };
  closing?: { title: string; body: string; cta?: string };
}

const HERO_IDS = heroExampleIds.slice(0, 2);

export default function HomePage({
  content,
  useCases = [],
  platforms = [],
  guides = [],
}: {
  content: HomeContent;
  useCases?: UseCase[];
  platforms?: { id: string; name: string; url: string }[];
  guides?: { title: string; url: string }[];
}) {
  const hub = useTranslations('landing.hub.home');
  const nav = useTranslations('landing.nav');
  const { hero, tools, how, sellers, limits, pricing, faq } = content;
  const recolorText = useTranslations('pages').raw(
    'clothes-color-changer.examples'
  ) as RecolorPageContent['examples'];
  const hasHero = shotExamples(HERO_IDS).length === 2;

  return (
    <ClientMessages
      namespaces={[
        'apparel.example',
        'apparel.tool.compare',
        'pages.examples.interaction',
        'pages.examples.v3',
        'pages.examples.categories',
      ]}
    >
      {/* 1. hero */}
      <section className="editorial-hero pt-7 pb-8 md:pt-10 md:pb-10 lg:pt-12">
        <div className="shell grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <p
              className="eyebrow rise mb-4 flex flex-wrap items-center gap-x-3 gap-y-1"
              aria-hidden
            >
              {tools.items.map((item, i) => (
                <span key={item.url} className="flex items-center gap-3">
                  {i > 0 && <span className="bg-line-strong h-px w-6" />}
                  {item.title}
                </span>
              ))}
            </p>
            <h1
              className="display-xl editorial-title rise"
              style={{ '--d': '60ms' } as React.CSSProperties}
            >
              {/* the spaces keep the lines as separate words in the text
                  that search engines and screen readers read */}
              {hero.lines
                ? hero.lines.map((line, index) => (
                    <Fragment key={line}>
                      {index > 0 && ' '}
                      <span
                        className={
                          index === 2 ? 'hero-title-accent block' : 'block'
                        }
                      >
                        {line}
                      </span>
                    </Fragment>
                  ))
                : hero.title}
            </h1>
            <p
              className="lede rise mt-4 max-w-[44ch]"
              style={{ '--d': '140ms' } as React.CSSProperties}
            >
              {hero.subtitle}
            </p>
            <div
              className="rise mt-6 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7"
              style={{ '--d': '220ms' } as React.CSSProperties}
            >
              <Link href="/ghost-mannequin" className="btn btn-ink h-14 px-7">
                {hero.cta}
                <Arrow />
              </Link>
              <Link href="/flat-lay" className="link-u whitespace-nowrap">
                {hero.secondary}
              </Link>
            </div>
          </div>
          {/* no entrance fade here: this image is the LCP element */}
          <div className="lg:col-span-6">
            {hasHero ? (
              <HeroCompare examples={shotExamples(heroExampleIds)} />
            ) : (
              <GarmentIllustration />
            )}
          </div>
        </div>
        <div className="shell mt-7 md:mt-8">
          <TrustStrip />
          {platforms.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="eyebrow">{hub('sized_for')}</span>
              {platforms.map((p) => (
                <Link
                  key={p.id}
                  href={p.url}
                  className="text-text-sub hover:text-text text-[0.9375rem] font-semibold tracking-tight"
                >
                  {p.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
      <div className="shell pb-10 md:pb-14">
        <p className="lede max-w-4xl">{content.entity_definition}</p>
      </div>

      {/* 2. three drag-to-compare cases, one per input type; the full
          notes and detail crops live on /examples */}
      <Section tone="sub">
        <SectionHead
          index={1}
          title={hub('showcase.title')}
          intro={hub('showcase.intro')}
        >
          <Link href="/examples" className="btn btn-quiet mt-6">
            {hub('all_examples')}
            <Arrow />
          </Link>
        </SectionHead>
        <HomeShowcase />
        <ExampleActions href="/ghost-mannequin" />
      </Section>

      <DetailEvidenceBlock />

      {/* 3. the two tools */}
      <Section className="pt-10 md:pt-10 lg:pt-12">
        <SectionHead index={2} title={tools.title}>
          {content.effect && (
            <p className="text-text-sub text-[1.0625rem] leading-relaxed">
              {content.effect.body}{' '}
              <Link href={content.effect.link.url} className="link-u">
                {content.effect.link.label}
              </Link>
            </p>
          )}
        </SectionHead>
        <div className="mt-7 grid gap-6 md:mt-9 md:grid-cols-2 md:gap-8">
          {tools.items.map((item, i) => {
            const [example] = item.example ? shotExamples([item.example]) : [];
            return (
              <Link
                key={item.url}
                href={item.url}
                className="group reveal border-line bg-card lift hover:border-line-strong flex flex-col rounded-3xl border p-3 md:p-4"
              >
                {example && (
                  <ExamplePair
                    example={example}
                    sizes="(min-width: 768px) 24vw, 50vw"
                  />
                )}
                {item.onmodel && <OnModelCover id={item.onmodel} />}
                {item.recolor && (
                  <RecolorPair
                    id={item.recolor}
                    text={recolorText.items[item.recolor]}
                    beforeLabel={recolorText.before}
                    methodLabel=""
                    details={false}
                    sizes="(min-width: 1024px) 15vw, (min-width: 768px) 24vw, 45vw"
                  />
                )}
                <div className="flex flex-1 flex-col px-3 pt-6 pb-4 md:px-5 md:pt-8 md:pb-5">
                  <div className="flex items-center justify-between gap-4">
                    <span className="eyebrow">{pad(i + 1)}</span>
                    <SmartIcon
                      name={item.icon}
                      size={20}
                      strokeWidth={1.5}
                      className="text-text"
                    />
                  </div>
                  <h3 className="display-sm mt-4">{item.title}</h3>
                  <p className="text-text-sub mt-2 flex-1">{item.body}</p>
                  <span className="text-primary mt-6 inline-flex items-center gap-2 font-semibold">
                    {item.anchor}
                    <Arrow />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
        {useCases.length > 0 && (
          <div className="mt-12 border-t border-line pt-8">
            <h3 className="display-sm">{hub('use_cases.title')}</h3>
            <p className="text-text-sub mt-3">{hub('use_cases.intro')}</p>
            <ExampleRail className="reveal mt-7 sm:grid-cols-2 sm:gap-5 md:mt-9 lg:grid-cols-3">
              {useCases.map((u) => (
                <UseCaseCard key={u.url} useCase={u} />
              ))}
            </ExampleRail>
            <div className="border-line mt-10 flex flex-col gap-4 border-t pt-6 md:flex-row md:items-center md:gap-8">
              <p className="eyebrow shrink-0">{nav('by_platform')}</p>
              <ul className="flex flex-wrap gap-2">
                {platforms.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={p.url}
                      className="press bg-bg-sub text-text hover:bg-line inline-flex rounded-full px-4 py-2 text-sm font-medium"
                    >
                      {p.name}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/use-cases"
                className="link-u link-arrow inline-flex items-center gap-2 md:ml-auto"
              >
                {hub('use_cases.all')}
                <Arrow />
              </Link>
            </div>
          </div>
        )}
      </Section>

      {/* 5. how it works, and who it is for */}
      <Section>
        <SectionHead index={4} title={how.title} />
        <Steps
          steps={how.steps.map((s) => ({
            title: s.title,
            body: s.description,
          }))}
        />
        <div className="bg-bg-sub mt-10 grid gap-10 rounded-3xl p-6 md:mt-12 md:p-10 lg:grid-cols-12 lg:gap-8">
          <h2 className="display-sm reveal lg:col-span-4">{sellers.title}</h2>
          <ul className="grid gap-8 sm:grid-cols-3 lg:col-span-8">
            {sellers.items.map((item) => (
              <li key={item.title} className="reveal">
                <span className="bg-card text-text flex size-11 items-center justify-center rounded-full">
                  <SmartIcon name={item.icon} size={20} strokeWidth={1.5} />
                </span>
                <h3 className="text-text mt-5 font-semibold tracking-tight">
                  {item.title}
                </h3>
                <p className="text-text-sub mt-1.5 text-[0.9375rem]">
                  {item.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* 6. what the AI changes */}
      <Section tone="sub">
        <SplitText
          index={5}
          title={limits.title}
          paragraphs={limits.paragraphs}
        />
      </Section>

      {/* 7. pricing, on the dark band */}
      <Section tone="night">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="reveal lg:col-span-5">
            <p className="eyebrow text-night-sub mb-5 flex items-center gap-3">
              <span className="text-night-text">{pad(6)}</span>
              <span className="bg-night-line h-px w-10" />
            </p>
            <h2 className="display-lg text-night-text">{pricing.title}</h2>
            <Link href="/pricing" className="btn btn-light mt-10">
              {pricing.link}
              <Arrow />
            </Link>
          </div>
          <ul className="lg:col-span-6 lg:col-start-7">
            {pricing.items.map((item, i) => (
              <li
                key={item}
                className="reveal border-night-line flex gap-6 border-t py-7 last:border-b md:gap-10"
              >
                <span className="eyebrow text-night-sub pt-1.5">
                  {pad(i + 1)}
                </span>
                <span className="text-night-text text-lg leading-snug md:text-xl">
                  <TrialText text={item} fallback={pricing.trial_fallback} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* 8. faq */}
      <Section>
        <SplitText index={7} title={faq.title}>
          <FaqList items={faq.items} />
        </SplitText>
      </Section>

      {/* guides, English only */}
      {guides.length > 0 && (
        <Section className="pt-0 md:pt-0 lg:pt-0">
          <div className="border-text grid gap-8 border-t pt-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="display-sm">{hub('guides.title')}</h2>
              <Link href="/guides" className="link-u mt-4 inline-block">
                {hub('guides.all')}
              </Link>
            </div>
            <ul className="grid gap-4 sm:grid-cols-3 lg:col-span-8">
              {guides.map((g) => (
                <li key={g.url}>
                  <Link
                    href={g.url}
                    className="group lift border-line bg-card hover:border-line-strong flex h-full flex-col justify-between gap-6 rounded-2xl border p-5"
                  >
                    <span className="text-text font-semibold tracking-tight">
                      {g.title}
                    </span>
                    <Arrow />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      {/* 9. closing call to action */}
      {content.closing && (
        <Section className="pt-0 md:pt-0 lg:pt-0">
          <div className="reveal border-line bg-card relative overflow-hidden rounded-3xl border px-6 py-9 text-center md:px-12 md:py-12">
            <h2 className="display-lg mx-auto max-w-[20ch]">
              {content.closing.title}
            </h2>
            <p className="lede mx-auto mt-3 max-w-[52ch]">
              {content.closing.body}
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-5 sm:flex-row sm:gap-7">
              <Link href="/ghost-mannequin" className="btn btn-ink h-14 px-7">
                {content.closing.cta || hero.cta}
                <Arrow />
              </Link>
              <Link href="/flat-lay" className="link-u">
                {hero.secondary}
              </Link>
            </div>
          </div>
        </Section>
      )}
    </ClientMessages>
  );
}

export type { HomeContent };
