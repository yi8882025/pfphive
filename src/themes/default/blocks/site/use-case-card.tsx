import { useTranslations } from 'next-intl';

import { shotExamples } from '@/config/apparel-examples';
import type { UseCase } from '@/config/keyword-pages';
import { Link } from '@/core/i18n/navigation';
import { cn } from '@/shared/lib/utils';

import { Arrow } from './section';
import { FillImage } from './fill-image';

/**
 * A keyword page as a card: its before/after thumbnail, link text, a
 * line of description and the tool it uses. Used on the use-cases hub,
 * the home page, the tool pages and as related links on keyword pages.
 */
export function UseCaseCard({
  useCase,
  className,
  tone = 'card',
}: {
  useCase: UseCase;
  className?: string;
  tone?: 'card' | 'night';
}) {
  const t = useTranslations('apparel.example');
  const [example] = shotExamples([useCase.page.example]);
  const night = tone === 'night';
  return (
    <Link
      href={useCase.url}
      className={cn(
        'group lift flex flex-col overflow-hidden rounded-2xl border',
        night
          ? 'border-night-line hover:border-night-sub'
          : 'border-line bg-card hover:border-line-strong',
        className
      )}
    >
      {example && (
        <span className="grid grid-cols-2 gap-px">
          {[example.before!, example.after!].map((src) => (
            <span
              key={src}
              className="zoom-frame bg-bg-sub relative aspect-[4/3]"
            >
              <FillImage
                width={1024}
                height={768}
                src={src}
                alt=""
                sizes="(min-width: 1024px) 14vw, (min-width: 640px) 24vw, 42vw"
                className="object-cover"
              />
            </span>
          ))}
        </span>
      )}
      <span className="flex flex-1 flex-col p-5">
        <span
          className={cn('eyebrow text-[0.6875rem]', night && 'text-night-sub')}
        >
          {t(`output.${useCase.page.tool}`)}
        </span>
        <span
          className={cn(
            'mt-2 flex items-start justify-between gap-3 text-[1.0625rem] leading-snug font-semibold tracking-tight',
            night ? 'text-night-text' : 'text-text'
          )}
        >
          {useCase.anchor}
          <Arrow className="mt-1" />
        </span>
        {useCase.description && (
          <span
            className={cn(
              'mt-2 line-clamp-3 text-sm leading-relaxed',
              night ? 'text-night-sub' : 'text-text-sub'
            )}
          >
            {useCase.description}
          </span>
        )}
      </span>
    </Link>
  );
}

/** Grid columns that leave no lone card on the last row */
export function useCaseGrid(count: number) {
  if (count === 4) return 'grid gap-5 sm:grid-cols-2 lg:grid-cols-4';
  if (count === 2) return 'grid gap-5 sm:grid-cols-2';
  return 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';
}
