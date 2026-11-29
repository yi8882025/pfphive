import { NewExamples } from '../blocks/site/new-examples';
import { ExampleActions } from '../blocks/site/conversion-blocks';
import { ClientMessages } from '@/shared/blocks/common/client-messages';
import { envConfigs } from '@/config';
import { ApparelTool as ToolName, InputType } from '@/config/apparel';
import { shotExamples } from '@/config/apparel-examples';
import { loadUseCases } from '@/config/keyword-pages';
import { Link } from '@/core/i18n/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { ApparelTool } from '../blocks/site/apparel-tool';
import { TaskNavigation } from '../blocks/site/task-navigation';
import { ExamplePair } from '../blocks/site/example-pair';
import { ExampleResult } from '../blocks/site/example-result';
import { UseCaseCard, useCaseGrid } from '../blocks/site/use-case-card';
import { FaqItem, FaqList } from '../blocks/site/faq-list';
import { GuideLinks } from '../blocks/site/guide-links';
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

export interface ToolPageContent {
  task_navigation?: { label: string; links: { title: string; href: string }[] };
  breadcrumb: string;
  h1: string;
  subtitle: string;
  best_for?: string;
  generate_label: string;
  sign_in: string;
  limit_note: string;
  input_notes?: Partial<Record<InputType, string>>;
  examples: {
    title: string;
    items: { id?: string; title: string; body: string; ids: string[] }[];
  };
  best: {
    title: string;
    intro: string;
    items: {
      title: string;
      body: string;
      link?: { before?: string; anchor: string; after?: string; url: string };
    }[];
  };
  // what the effect is (ghost mannequin only), with an optional in-text
  // link to a related page in this locale
  effect?: {
    title: string;
    paragraphs: string[];
    link?: { before: string; anchor: string; after: string; url: string };
  };
  supplementary?: { title: string; paragraphs: string[] };
  start_tasks: { title: string };
  batch_note: string;
  how: { title: string; steps: { title: string; description: string }[] };
  limits: { title: string; paragraphs: string[] };
  // what to compare before publishing
  check?: {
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

/** Tool first, then examples and the content that explains it. */
// the guides each tool page points to, most useful first
const toolGuides: Record<ToolName, string[]> = {
  ghost: [
    'how-to-photograph-clothes-for-ghost-mannequin',
    'ghost-mannequin-vs-flat-lay',
    'clothing-product-photography-cost',
  ],
  flatlay: [
    'how-to-shoot-clothing-flat-lay',
    'clothing-product-photo-requirements',
    'ghost-mannequin-vs-flat-lay',
  ],
};

export default async function ToolPage({
  tool,
  content,
}: {
  tool: ToolName;
  content: ToolPageContent;
}) {
  const c = content;
  const hub = await getTranslations('landing.hub.tool');
  const nav = await getTranslations('landing.nav');
  const previews =
    tool === 'flatlay'
      ? c.examples.items
          .flatMap((group) => shotExamples(group.ids).slice(0, 1))
          .slice(0, 3)
      : [];
  let index = 0;
  const next = () => ++index;
  const useCases = (await loadUseCases(await getLocale())).filter(
    (u) => u.page.tool === tool
  );

  return (
    <>
      <section className="tool-intro pt-4 pb-14 md:pt-8 md:pb-20">
        <div className="shell flex flex-col md:block">
          <Breadcrumbs
            items={[
              { name: envConfigs.app_name, href: '/' },
              { name: c.breadcrumb },
            ]}
          />
          <div className="mt-4 grid gap-3 md:mt-6 md:gap-4 lg:grid-cols-12 lg:items-end lg:gap-8">
            <h1 className="display-lg rise lg:col-span-7">{c.h1}</h1>
            <p
              className="lede rise text-base! sm:text-lg! lg:col-span-5"
              style={{ '--d': '80ms' } as React.CSSProperties}
            >
              {c.subtitle}
            </p>
          </div>
          <TaskNavigation content={c.task_navigation} />
          {previews.length > 0 && (
            <div className="order-1 mt-6 max-w-2xl lg:hidden" data-tool-results>
              <p className="eyebrow">{c.examples.title}</p>
              <div className="mt-3 grid grid-cols-3 gap-3 sm:gap-5">
                {previews.map((example) => (
                  <ExampleResult key={example.id} example={example} />
                ))}
              </div>
            </div>
          )}
          <div
            id="garment-upload"
            tabIndex={-1}
            className="mt-5 scroll-mt-24 md:mt-8"
          >
            <ClientMessages namespaces={['apparel.tool', 'common.uploader']}>
              <ApparelTool
                tool={tool}
                generateLabel={c.generate_label}
                signInCopy={c.sign_in}
                limitNote={c.limit_note}
                inputNotes={c.input_notes}
              />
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
          intro={hub('sample_note')}
        />
        <div className="mt-12 space-y-16 md:mt-16 md:space-y-24">
          {c.examples.items.map((group) => {
            const shots = shotExamples(group.ids);
            return (
              <div
                key={group.title}
                id={group.id}
                className="scroll-mt-24 grid gap-8 lg:grid-cols-12 lg:gap-8"
              >
                <div className="reveal lg:col-span-4">
                  <h3 className="display-sm lg:sticky lg:top-28">
                    {group.title}
                  </h3>
                  <p className="text-text-sub mt-4 max-w-[44ch]">
                    {group.body}
                  </p>
                </div>
                {shots.length > 0 && (
                  <ExampleRail className="reveal sm:grid-cols-2 lg:col-span-8">
                    {shots.map((example) => (
                      <ExamplePair
                        key={example.id}
                        example={example}
                        sizes="(min-width: 1024px) 17vw, (min-width: 640px) 45vw, 84vw"
                      />
                    ))}
                  </ExampleRail>
                )}
              </div>
            );
          })}
        </div>
        {tool === 'ghost' && <NewExamples />}
        <ExampleActions />
      </Section>

      <Section tone="sub">
        <SectionHead index={next()} title={c.best.title} intro={c.best.intro} />
        <Points items={c.best.items} />
      </Section>

      {/* sections that continue the band above share its tone */}
      {c.effect && (
        <Section tone="sub" className="pt-0 md:pt-0 lg:pt-0">
          <SplitText
            index={next()}
            title={c.effect.title}
            paragraphs={c.effect.paragraphs}
          >
            {c.effect.link && (
              <p className="text-text-sub mt-3 text-[1.0625rem] leading-relaxed">
                {c.effect.link.before}
                <Link href={c.effect.link.url} className="link-u">
                  {c.effect.link.anchor}
                </Link>
                {c.effect.link.after}
              </p>
            )}
          </SplitText>
        </Section>
      )}

      {c.supplementary && (
        <Section tone="sub" className="pt-0 md:pt-0 lg:pt-0">
          <SplitText
            index={next()}
            title={c.supplementary.title}
            paragraphs={c.supplementary.paragraphs}
          />
        </Section>
      )}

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
        <SplitText
          index={next()}
          title={c.limits.title}
          paragraphs={c.limits.paragraphs}
        />
      </Section>

      {c.check && (
        <Section tone="sub" className="pt-0 md:pt-0 lg:pt-0">
          <SectionHead
            index={next()}
            title={c.check.title}
            intro={c.check.intro}
          />
          <Points items={c.check.items} />
        </Section>
      )}

      <Section id="task-pricing" className="scroll-mt-24">
        <SplitText index={next()} title={c.pricing.title}>
          <p className="text-text-sub text-[1.0625rem] leading-relaxed">
            {c.pricing.body}
          </p>
          <p className="text-text-sub mt-4">{c.batch_note}</p>
          <Link href="/pricing" className="btn btn-quiet mt-8">
            {c.pricing.link}
            <Arrow />
          </Link>
        </SplitText>
      </Section>

      <Section className="pt-0 md:pt-0 lg:pt-0">
        <SplitText index={next()} title={c.faq.title}>
          <FaqList items={c.faq.items} />
        </SplitText>
      </Section>

      {/* this tool's keyword pages, so the tool page links down to them */}
      {useCases.length > 0 && (
        <Section className="pt-0 md:pt-0 lg:pt-0">
          <SectionHead title={c.start_tasks.title}>
            <Link href="/use-cases" className="btn btn-quiet">
              {nav('all_use_cases')}
              <Arrow />
            </Link>
          </SectionHead>
          <ExampleRail
            className={`reveal mt-10 md:mt-14 sm:gap-5 ${useCaseGrid(useCases.length).replace('grid gap-5 ', '')}`}
          >
            {useCases.map((u) => (
              <UseCaseCard key={u.url} useCase={u} />
            ))}
          </ExampleRail>
        </Section>
      )}

      <GuideLinks slugs={toolGuides[tool]} />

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
