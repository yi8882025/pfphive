import { useTranslations } from 'next-intl';

import { exampleComparisons, shotExamples } from '@/config/apparel-examples';

import { useExampleText } from './example-pair';
import { FillImage } from './fill-image';

function Comparison({
  id,
  observationId,
  basicId,
  standardId,
}: {
  id: string;
  observationId?: string;
  basicId: string;
  standardId: string;
}) {
  const t = useTranslations('apparel.example');
  const [basic] = shotExamples([basicId]);
  const [standard] = shotExamples([standardId]);
  const basicText = useExampleText(basic);
  const standardText = useExampleText(standard);
  const [observation] = shotExamples([observationId || standardId]);
  const observationText = useExampleText(observation);
  return (
    <figure data-quality-comparison={id} className="min-w-0">
      <h3 className="text-text mb-3 font-semibold">
        {id} · {basicText.garment}
      </h3>
      <div className="grid grid-cols-3 gap-2">
        {[
          {
            src: basic.before!,
            label: basicText.input,
            alt: basicText.beforeAlt,
          },
          {
            src: basic.after!,
            label: t('mode.basic'),
            alt: basicText.afterAlt,
          },
          {
            src: standard.after!,
            label: t('mode.standard'),
            alt: standardText.afterAlt,
          },
        ].map((panel) => (
          <div key={panel.src} className="min-w-0">
            <div className="border-line bg-card relative aspect-square overflow-hidden rounded-xl border">
              <FillImage
                src={panel.src}
                alt={panel.alt}
                sizes="(min-width: 1024px) 15vw, 28vw"
                className="object-contain"
              />
            </div>
            <p className="text-text-sub mt-2 text-xs">{panel.label}</p>
          </div>
        ))}
      </div>
      <figcaption className="text-text-sub mt-3 text-sm">
        <p>{observationText.point}</p>
        {basicText.note && (
          <p className="mt-2">
            {t('mode.basic')}: {basicText.note}
          </p>
        )}
        {standardText.note && (
          <p className="mt-2">
            {t('mode.standard')}: {standardText.note}
          </p>
        )}
        <p className="mt-2">
          {t('mode.basic')}: {basicText.attempt} · {t('mode.standard')}:{' '}
          {standardText.attempt}
        </p>
      </figcaption>
    </figure>
  );
}

/** All three panels are in the initial server HTML. */
export function ExampleComparisons() {
  const t = useTranslations('pages.examples.comparison');
  const ready = exampleComparisons.filter(
    ({ basic, standard }) => shotExamples([basic, standard]).length === 2
  );
  if (!ready.length) return null;
  return (
    <section className="mt-16" aria-labelledby="quality-comparison-heading">
      <h2 id="quality-comparison-heading" className="display-md">
        {t('title')}
      </h2>
      <p className="lede mt-4 max-w-[72ch]">{t('body')}</p>
      <div className="mt-8 grid gap-x-8 gap-y-12 lg:grid-cols-2">
        {ready.map(({ id, basic, standard, observation }) => (
          <Comparison
            key={id}
            id={id}
            basicId={basic}
            standardId={standard}
            observationId={observation}
          />
        ))}
      </div>
    </section>
  );
}
