import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { shotExamples } from '@/config/apparel-examples';
import { CompareSlider } from './compare-slider';
import { useExampleText } from './example-pair';
import type { ApparelExample } from '@/config/apparel-examples';

// one case per input type: hanger, flat lay, mannequin
const SHOWCASE_IDS = ['V1', 'V3', 'V6'];

function ShowcaseCard({ example }: { example: ApparelExample }) {
  const t = useTranslations('landing.hub.home.showcase');
  const text = useExampleText(example);
  return (
    <figure className="reveal border-line bg-card flex flex-col overflow-hidden rounded-2xl border">
      <CompareSlider
        before={example.before!}
        after={example.after!}
        beforeAlt={text.beforeAlt}
        afterAlt={text.afterAlt}
        beforeLabel={text.input}
        afterLabel={text.output}
        dragLabel={t('drag', { garment: text.garment })}
        width={example.width}
        height={example.height}
        sizes="(min-width: 768px) 30vw, 90vw"
      />
      <figcaption className="flex flex-1 flex-col px-4 pt-4 pb-4 md:px-5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-text font-semibold tracking-tight">
            {text.garment}
          </span>
          <span className="text-text-sub shrink-0 text-sm">
            {text.input} → {text.output}
          </span>
        </div>
        {/* every difference from the original stays one tap away */}
        <details className="group mt-3 text-sm">
          <summary className="text-primary min-h-11 inline-flex cursor-pointer list-none items-center gap-1.5 py-2 font-medium [&::-webkit-details-marker]:hidden">
            {t('changed')}
            <ChevronDown
              aria-hidden
              size={16}
              strokeWidth={1.75}
              className="transition-transform duration-200 ease-(--ease) group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <p className="text-text-sub leading-relaxed">{text.note}</p>
        </details>
      </figcaption>
    </figure>
  );
}

export function HomeShowcase() {
  const tool = useTranslations('landing.hub.tool');
  return (
    <>
      <div
        data-home-showcase
        className="mt-7 grid gap-6 md:mt-9 md:grid-cols-3 lg:gap-8"
      >
        {shotExamples(SHOWCASE_IDS).map((example) => (
          <ShowcaseCard key={example.id} example={example} />
        ))}
      </div>
      <p className="text-text-sub mt-5 text-sm">{tool('sample_note')}</p>
    </>
  );
}
