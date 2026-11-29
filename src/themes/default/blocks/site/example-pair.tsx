import { useTranslations } from 'next-intl';

import { ApparelExample } from '@/config/apparel-examples';
import { cn } from '@/shared/lib/utils';
import { FillImage } from './fill-image';

/** Translated labels and alt text for one before/after case */
export function useExampleText(example: ApparelExample) {
  const t = useTranslations('apparel.example');
  const messages = useTranslations();
  const tv = (key: string) => messages(`pages.examples.v3.${key}`);
  const isNew = example.batch === 'v3';
  // captions and alt text come from the locale; the config is the fallback
  const caseKey = `cases.${example.id}`;
  const garment = isNew
    ? tv(`cases.${example.id}.garment`)
    : t.has(`${caseKey}.garment`)
      ? t(`${caseKey}.garment`)
      : example.garment;
  const point = isNew
    ? tv('settings')
    : t.has(`${caseKey}.point`)
      ? t(`${caseKey}.point`)
      : example.point;
  const input = t(`input.${example.inputType}`);
  const output = t(`output.${example.tool}`);
  return {
    garment,
    detailLabel: isNew ? tv(`cases.${example.id}.detail`) : '',
    originalDetail: isNew ? tv('original_detail') : '',
    resultDetail: isNew ? tv('result_detail') : '',
    disclosure: isNew ? tv('disclosure') : '',
    mode: example.resolution
      ? t(`mode.${example.resolution === '2K' ? 'standard' : 'basic'}`)
      : '',
    point,
    input,
    output,
    note: isNew
      ? tv(`cases.${example.id}.note`)
      : example.note
        ? t(`notes.${example.note}`)
        : '',
    attempt: isNew
      ? messages('pages.examples.v3.attempt', {
          n: example.attempt!,
          total: example.attempts!,
        })
      : example.attempt
        ? t('attempt', { n: example.attempt })
        : '',
    beforeAlt: t('before_alt', { garment, input }),
    afterAlt: t('after_alt', { garment, output }),
  };
}

/**
 * One real before/after case: both frames side by side on one plate,
 * labelled with the input and output type, captioned like a catalogue
 * figure.
 */
const halveSizes = (sizes: string) =>
  sizes.replace(
    /(\d+(?:\.\d+)?)(vw|px)/g,
    (_, n: string, unit: string) => `${Math.round(Number(n) / 2)}${unit}`
  );

export function ExamplePair({
  example,
  priority = false,
  sizes = '(min-width: 1024px) 22vw, 50vw',
  details = true,
  className,
}: {
  example: ApparelExample;
  // above-the-fold examples must not lazy load
  priority?: boolean;
  sizes?: string;
  // also say which attempt is shown (the examples page)
  details?: boolean;
  className?: string;
}) {
  const text = useExampleText(example);
  return (
    <figure className={cn('group', className)} data-example-pair={example.id}>
      <div
        className={cn(
          'border-line bg-card grid items-center gap-px overflow-hidden rounded-2xl border',
          example.batch === 'v3' ? 'grid-cols-2' : 'grid-cols-[1fr_2fr]'
        )}
      >
        {[
          { src: example.before!, alt: text.beforeAlt, label: text.input },
          { src: example.after!, alt: text.afterAlt, label: text.output },
        ].map((img, i) => (
          <div
            key={img.src}
            className="zoom-frame bg-card relative aspect-square"
          >
            <FillImage
              src={img.src}
              alt={img.alt}
              width={example.width}
              height={example.height}
              priority={priority}
              // the before cell is a third of the plate, the after cell two
              // thirds: request the smaller image for the before photo
              sizes={
                example.batch === 'v3' || i === 0 ? halveSizes(sizes) : sizes
              }
              className="object-contain"
            />
            <span
              className={cn(
                'eyebrow absolute top-2.5 left-2.5 max-w-[calc(100%-1.25rem)] rounded-full px-2 py-0.5 text-[0.625rem] md:text-[0.6875rem]',
                i === 0 ? 'bg-card/95 text-text' : 'bg-text text-card'
              )}
            >
              {img.label}
            </span>
          </div>
        ))}
      </div>
      {example.detail && (
        <div className="mt-3" data-example-detail={example.id}>
          <p className="text-text-sub mb-2 text-sm">{text.detailLabel}</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { src: example.detail.before, label: text.originalDetail },
              { src: example.detail.after, label: text.resultDetail },
            ].map((image) => (
              <div key={image.src}>
                <div className="bg-card border-line relative aspect-square overflow-hidden rounded-lg border">
                  <FillImage
                    src={image.src}
                    alt={`${text.garment}: ${image.label}`}
                    width={example.detail!.width}
                    height={example.detail!.height}
                    sizes={halveSizes(sizes)}
                    className="object-contain"
                  />
                </div>
                <span className="text-text-sub mt-1 block text-xs">
                  {image.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      <figcaption className="mt-3 text-sm">
        {text.disclosure && (
          <span className="text-text-sub mb-2 block text-xs">
            {text.disclosure}
          </span>
        )}
        <span className="flex items-baseline gap-3">
          <span className="eyebrow shrink-0 text-[0.6875rem]">
            {example.id}
          </span>
          <span className="text-text font-medium">{text.garment}</span>
        </span>
        <span className="text-text-sub mt-1 block">
          {text.mode && `${text.mode} · `}
          {text.point}
        </span>
        {/* differences from the input photo are always disclosed */}
        {text.note && (
          <span
            className={cn(
              'mt-1.5 block',
              example.issue ? 'text-warn-ink font-medium' : 'text-text-sub'
            )}
          >
            {text.note}
          </span>
        )}
        {details && text.attempt && (
          <span className="text-text-sub mt-1 block">{text.attempt}</span>
        )}
      </figcaption>
    </figure>
  );
}
