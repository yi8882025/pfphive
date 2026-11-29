import { getTranslations } from 'next-intl/server';

import { envConfigs } from '@/config';
import { onModelExamples } from '@/config/onmodel-examples';
import { Link } from '@/core/i18n/navigation';
import { ClientMessages } from '@/shared/blocks/common/client-messages';

import { FaqItem, FaqList } from '../blocks/site/faq-list';
import { GuideLinks } from '../blocks/site/guide-links';
import { OnModelTool } from '../blocks/site/onmodel-tool';
import {
  Arrow,
  Breadcrumbs,
  ExampleRail,
  Points,
  Section,
  SectionHead,
  SplitText,
  Steps,
  TrustStrip,
} from '../blocks/site/section';
import { FillImage } from '../blocks/site/fill-image';

export interface OnModelPageContent {
  breadcrumb: string;
  h1: string;
  subtitle: string;
  best_for?: string;
  examples: {
    title: string;
    intro: string;
    before: string;
    after: string;
    items: Record<string, { title: string; note: string; alt: string }>;
  };
  how: { title: string; steps: { title: string; description: string }[] };
  best: {
    title: string;
    intro: string;
    items: { title: string; body: string }[];
  };
  // what a virtual model is, against a model photoshoot
  virtual: { title: string; paragraphs: string[] };
  limits: { title: string; paragraphs: string[] };
  check: {
    title: string;
    intro: string;
    items: { title: string; body: string }[];
  };
  pricing: { title: string; body: string; link: string };
  faq: { title: string; items: FaqItem[] };
  cross: {
    title: string;
    before: string;
    anchor: string;
    after: string;
    url: string;
  };
}

/** The homepage tool card's picture: garment and model photo, no caption. */
export function OnModelCover({ id }: { id: string }) {
  const example = onModelExamples.find((e) => e.id === id);
  if (!example) return null;
  return (
    <div className="border-line bg-card grid grid-cols-2 gap-px overflow-hidden rounded-2xl border">
      {[example.before, example.after].map((src) => (
        <div key={src} className="bg-card relative aspect-[3/4]">
          <FillImage
            width={768}
            height={1024}
            src={src}
            alt=""
            sizes="(min-width: 768px) 22vw, 45vw"
            className="object-contain"
          />
        </div>
      ))}
    </div>
  );
}

/** One on-model example: the garment image and the model photo. */
function OnModelPair({
  id,
  text,
  beforeLabel,
  afterLabel,
}: {
  id: string;
  text: { title: string; note: string; alt: string };
  beforeLabel: string;
  afterLabel: string;
}) {
  const example = onModelExamples.find((e) => e.id === id);
  if (!example) return null;
  return (
    <figure data-onmodel-example={id}>
      <div className="border-line bg-card grid grid-cols-2 gap-px overflow-hidden rounded-2xl border">
        {[
          { src: example.before, alt: '', label: beforeLabel },
          { src: example.after, alt: text.alt, label: afterLabel },
        ].map((img) => (
          <div key={img.src} className="bg-card relative aspect-[3/4]">
            <FillImage
              width={768}
              height={1024}
              src={img.src}
              alt={img.alt}
              sizes="(min-width: 1024px) 12vw, 42vw"
              className="object-contain"
            />
            <span className="eyebrow bg-card/95 text-text absolute top-2 left-2 rounded-full px-2 py-0.5 text-[0.625rem]">
              {img.label}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-sm">
        <span className="text-text block font-semibold">{text.title}</span>
        <span className="text-text-sub mt-1 block">{text.note}</span>
      </figcaption>
    </figure>
  );
}

export default async function OnModelPage({
  content,
}: {
  content: OnModelPageContent;
}) {
  const c = content;
  const hub = await getTranslations('landing.hub.tool');
  let index = 0;
  const next = () => ++index;

  return (
    <>
      <section className="tool-intro pt-6 pb-14 md:pt-8 md:pb-20">
        <div className="shell">
          <Breadcrumbs
            items={[
              { name: envConfigs.app_name, href: '/' },
              { name: c.breadcrumb },
            ]}
          />
          <div className="mt-6 grid gap-4 lg:grid-cols-12 lg:items-end lg:gap-8">
            <h1 className="display-lg rise lg:col-span-7">{c.h1}</h1>
            <p
              className="lede rise lg:col-span-5"
              style={{ '--d': '80ms' } as React.CSSProperties}
            >
              {c.subtitle}
            </p>
          </div>
          <div className="mt-8">
            <ClientMessages namespaces={['apparel.tool', 'apparel.onmodel']}>
              <OnModelTool />
            </ClientMessages>
          </div>
          <TrustStrip className="mt-10 md:mt-14" />
        </div>
      </section>
      {c.best_for && (
        <div className="shell pb-10 md:pb-14">
          <p className="lede max-w-4xl">{c.best_for}</p>
        </div>
      )}

      <Section className="pt-10 md:pt-14 lg:pt-16">
        <SectionHead
          index={next()}
          title={c.examples.title}
          intro={`${c.examples.intro} ${hub('sample_note')}`}
        />
        <ExampleRail className="reveal mt-12 sm:grid-cols-2 md:mt-16 lg:grid-cols-4">
          {Object.entries(c.examples.items).map(([id, text]) => (
            <OnModelPair
              key={id}
              id={id}
              text={text}
              beforeLabel={c.examples.before}
              afterLabel={c.examples.after}
            />
          ))}
        </ExampleRail>
      </Section>

      <Section>
        <SectionHead index={next()} title={c.how.title} />
        <Steps
          steps={c.how.steps.map((s) => ({
            title: s.title,
            body: s.description,
          }))}
        />
      </Section>

      <Section tone="sub">
        <SectionHead index={next()} title={c.best.title} intro={c.best.intro} />
        <Points items={c.best.items} />
      </Section>

      <Section tone="sub" className="pt-0 md:pt-0 lg:pt-0">
        <SplitText
          index={next()}
          title={c.virtual.title}
          paragraphs={c.virtual.paragraphs}
        />
      </Section>

      <Section tone="sub" className="pt-0 md:pt-0 lg:pt-0">
        <SplitText
          index={next()}
          title={c.limits.title}
          paragraphs={c.limits.paragraphs}
        />
      </Section>

      <Section>
        <SectionHead
          index={next()}
          title={c.check.title}
          intro={c.check.intro}
        />
        <Points items={c.check.items} />
      </Section>

      <Section tone="sub">
        <SplitText index={next()} title={c.pricing.title}>
          <p className="text-text-sub text-[1.0625rem] leading-relaxed">
            {c.pricing.body}
          </p>
          <Link href="/pricing" className="btn btn-quiet mt-8">
            {c.pricing.link}
            <Arrow />
          </Link>
        </SplitText>
      </Section>

      <Section>
        <SplitText index={next()} title={c.faq.title}>
          <FaqList items={c.faq.items} />
        </SplitText>
      </Section>

      <GuideLinks
        slugs={[
          'apparel-photography',
          'mannequin-photography',
          'clothing-product-photo-requirements',
        ]}
      />

      <Section className="pt-0 md:pt-0 lg:pt-0">
        <Link
          href={c.cross.url}
          className="group reveal bg-night text-night-text lift block rounded-3xl p-8 md:p-14"
        >
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <h2 className="display-md text-night-text md:col-span-7">
              {c.cross.title}
            </h2>
            <p className="text-night-sub md:col-span-5">
              {c.cross.before}
              <span className="text-night-text font-semibold underline underline-offset-4">
                {c.cross.anchor}
              </span>
              {c.cross.after}
            </p>
          </div>
          <span className="bg-night-text text-night mt-10 inline-flex size-12 items-center justify-center rounded-full">
            <Arrow className="size-5" />
          </span>
        </Link>
      </Section>
    </>
  );
}
