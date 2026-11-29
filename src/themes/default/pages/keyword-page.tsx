import {
  ExampleActions,
  SellerBenefits,
  DetailEvidenceBlock,
} from '../blocks/site/conversion-blocks';
import { ClientMessages } from '@/shared/blocks/common/client-messages';
import { getTranslations } from 'next-intl/server';

import { envConfigs } from '@/config';
import { apparelExamples, shotExamples } from '@/config/apparel-examples';
import {
  KeywordPage,
  KeywordPageContent,
  UseCase,
  toolPaths,
  keywordPageAlternates,
} from '@/config/keyword-pages';
import { localeTags } from '@/config/locale';
import { localizedUrl } from '@/shared/lib/seo';
import { Link } from '@/core/i18n/navigation';

import { ApparelTool } from '../blocks/site/apparel-tool';
import { TaskNavigation } from '../blocks/site/task-navigation';
import { ExamplePair } from '../blocks/site/example-pair';
import { WorkflowOverview } from '../blocks/site/workflow-overview';
import { FaqList } from '../blocks/site/faq-list';
import { ToolSwitch } from '../blocks/site/tool-switch';
import { GuideLinks } from '../blocks/site/guide-links';
import { UseCaseCard, useCaseGrid } from '../blocks/site/use-case-card';
import {
  Arrow,
  Breadcrumbs,
  Points,
  Section,
  SectionHead,
  SplitText,
  Steps,
  TrustStrip,
} from '../blocks/site/section';
import { ToolPageContent } from './tool-page';

/**
 * A keyword page: the tool first, preset for the intent, then the content
 * written for that search. Links back to the tool page and to the other
 * keyword pages of the same locale.
 */
export default async function KeywordPageView({
  page,
  content,
  related,
}: {
  page: KeywordPage;
  content: KeywordPageContent;
  related: UseCase[];
}) {
  const c = content;
  const taskLanguagePages = [
    'remove-hanger',
    'remove-person',
    'remove-mannequin',
  ].includes(page.group || '')
    ? keywordPageAlternates(page)
    : {};
  const languageNames: Record<string, string> = {
    en: 'English',
    pt: 'Português (Brasil)',
    ja: '日本語',
    vi: 'Tiếng Việt',
  };
  const languageLabel: Record<string, string> = {
    en: 'This task in other languages',
    pt: 'Esta tarefa em outros idiomas',
    ja: 'この操作を別の言語で',
    vi: 'Tác vụ này bằng ngôn ngữ khác',
  };
  const tp = await getTranslations('pages');
  const tn = await getTranslations('landing.nav');
  const hub = await getTranslations('landing.hub.tool');
  const toolContent = tp.raw(
    page.tool === 'ghost' ? 'ghost-mannequin' : 'flat-lay'
  ) as ToolPageContent;
  const toolPath = toolPaths[page.tool];
  const toolText = (tool: KeywordPage['tool']) =>
    tool === page.tool
      ? toolContent
      : (tp.raw(
          tool === 'ghost' ? 'ghost-mannequin' : 'flat-lay'
        ) as ToolPageContent);
  const switchTools =
    page.tools && c.tool_switch
      ? page.tools.map((tool) => {
          const text = toolText(tool);
          const item = c.tool_switch!.items[tool];
          return {
            tool,
            name: item?.name || text.h1,
            generateLabel: item?.generate_label || c.generate_label,
            signInCopy: text.sign_in,
            limitNote: text.limit_note,
            inputNotes: text.input_notes,
            preset: page.preset,
          };
        })
      : null;

  // cases that show this page's input type, when they have been shot
  // (one per tool on a page with a tool switch)
  const caseIds = (tool: KeywordPage['tool']) =>
    shotExamples(
      apparelExamples
        .filter(
          (e) =>
            !e.issue &&
            !e.closeUp &&
            e.tool === tool &&
            (!page.preset?.inputType || e.inputType === page.preset.inputType)
        )
        .map((e) => e.id)
    );
  const shots = page.tools
    ? page.tools.flatMap((tool) => caseIds(tool).slice(0, 1))
    : caseIds(page.tool).slice(0, 2);

  let index = 0;

  return (
    <>
      <section className="tool-intro pt-4 pb-14 md:pt-8 md:pb-20">
        <div className="shell">
          <Breadcrumbs
            items={[
              { name: envConfigs.app_name, href: '/' },
              { name: tp('use-cases.breadcrumb'), href: '/use-cases' },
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
          {c.workflow_note && (
            <p
              className="text-text-sub mt-3 max-w-[75ch] text-sm leading-relaxed"
              data-worn-workflow-note
            >
              {c.workflow_note}
            </p>
          )}
          {languageLabel[page.locale] &&
            Object.keys(taskLanguagePages).length > 0 && (
              <nav
                aria-label={languageLabel[page.locale]}
                className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm"
                data-task-languages
              >
                {Object.entries(taskLanguagePages)
                  .filter(
                    ([locale]) =>
                      locale !== page.locale && languageNames[locale]
                  )
                  .map(([locale, path]) => (
                    <a
                      key={locale}
                      href={localizedUrl(path, locale)}
                      hrefLang={localeTags[locale] || locale}
                      lang={localeTags[locale] || locale}
                      className="link-u inline-flex min-h-11 items-center py-2 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                      {languageNames[locale]}
                    </a>
                  ))}
              </nav>
            )}
          <div
            id="garment-upload"
            tabIndex={-1}
            className="mt-5 scroll-mt-24 md:mt-8"
          >
            <ClientMessages namespaces={['apparel.tool', 'common.uploader']}>
              {switchTools ? (
                <ToolSwitch label={c.tool_switch!.label} tools={switchTools} />
              ) : (
                <ApparelTool
                  tool={page.tool}
                  generateLabel={c.generate_label}
                  signInCopy={toolContent.sign_in}
                  limitNote={toolContent.limit_note}
                  inputNotes={toolContent.input_notes}
                  preset={page.preset}
                />
              )}
            </ClientMessages>
          </div>
          <TrustStrip className="mt-10 md:mt-14" />
        </div>
      </section>

      {shots.length > 0 && (
        <Section
          id="task-examples"
          className="scroll-mt-24 pt-4 md:pt-6 lg:pt-8"
        >
          <div className="grid gap-x-6 gap-y-10 md:grid-cols-2 md:gap-x-8">
            {shots.map((example) => (
              <ExamplePair
                key={example.id}
                example={example}
                className="reveal"
                sizes="(min-width: 768px) 25vw, 50vw"
              />
            ))}
          </div>
          <p className="text-text-sub mt-8 max-w-[68ch] text-sm">
            {hub('sample_note')}
          </p>
          <ExampleActions />
        </Section>
      )}

      {page.slug === 'clothing-photo-editor' && (
        <>
          <SellerBenefits />
          <DetailEvidenceBlock />
        </>
      )}

      {c.overview && (
        <Section>
          <WorkflowOverview overview={c.overview} />
        </Section>
      )}

      {c.evidence && (
        <Section>
          <div id="sample-evidence" className="scroll-mt-28">
            <SplitText
              title={c.evidence.title}
              paragraphs={c.evidence.paragraphs}
            />
            <nav
              aria-label="Example evidence"
              className="mt-8 flex flex-wrap gap-x-8 gap-y-4"
            >
              {c.evidence.links.map((link) => (
                <Link key={link.href} href={link.href} className="link-u">
                  {link.title}
                </Link>
              ))}
            </nav>
          </div>
        </Section>
      )}

      {c.sections.map((section, i) => {
        index += 1;
        const tone = i % 2 === 0 ? 'sub' : 'paper';
        if (section.items || section.steps) {
          return (
            <Section
              key={section.title}
              id={section.id}
              tone={tone}
              className={
                section.columns === 2
                  ? 'scroll-mt-24 [&_ol]:md:grid-cols-2 [&_div.grid]:md:grid-cols-2'
                  : 'scroll-mt-24'
              }
            >
              <SectionHead index={index} title={section.title} />
              {section.paragraphs && (
                <div className="text-text-sub mt-8 max-w-[68ch] space-y-5 text-[1.0625rem] leading-relaxed">
                  {section.paragraphs.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              )}
              {section.items && <Points items={section.items} />}
              {section.steps && <Steps steps={section.steps} />}
              {section.links && <SectionLinks links={section.links} />}
            </Section>
          );
        }
        return (
          <Section
            key={section.title}
            id={section.id}
            tone={tone}
            className="scroll-mt-24"
          >
            <SplitText
              index={index}
              title={section.title}
              paragraphs={section.paragraphs}
            >
              {section.links && <SectionLinks links={section.links} />}
            </SplitText>
          </Section>
        );
      })}

      <Section id="task-faq" className="scroll-mt-24">
        <SplitText index={index + 1} title={c.faq.title}>
          <FaqList items={c.faq.items} />
        </SplitText>
      </Section>

      {c.sources && (
        <Section>
          <h2 className="display-sm">Sources and product details</h2>
          <ul className="mt-6 space-y-4">
            {c.sources.map((source) => (
              <li key={source.href}>
                {source.href.startsWith('/') ? (
                  <Link href={source.href} className="link-u">
                    {source.title}
                  </Link>
                ) : (
                  <a href={source.href} className="link-u">
                    {source.title}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <GuideLinks tool={page.tool} limit={2} />

      {/* the tool this page presets, then every other use case */}
      <Section className="pt-0 md:pt-0 lg:pt-0">
        <nav aria-label={c.related_title}>
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <h2 className="display-md">{c.related_title}</h2>
            <Link href="/use-cases" className="link-u">
              {tn('all_use_cases')}
            </Link>
          </div>
          <Link
            href={toolPath}
            className="group lift bg-night text-night-text mt-10 flex items-center justify-between gap-6 rounded-2xl p-6 md:p-8"
          >
            <span className="display-sm text-night-text">{toolContent.h1}</span>
            <span className="bg-night-text text-night inline-flex size-11 shrink-0 items-center justify-center rounded-full">
              <Arrow className="size-5" />
            </span>
          </Link>
          <div className={`mt-5 ${useCaseGrid(related.length)}`}>
            {related.map((u) => (
              <UseCaseCard key={u.url} useCase={u} />
            ))}
          </div>
        </nav>
      </Section>
    </>
  );
}

function SectionLinks({ links }: { links: { title: string; href: string }[] }) {
  return (
    <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
      {links.map((link) => (
        <li key={link.href}>
          {link.href.startsWith('/') ? (
            <Link href={link.href} className="link-u">
              {link.title}
            </Link>
          ) : (
            <a href={link.href} className="link-u">
              {link.title}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
