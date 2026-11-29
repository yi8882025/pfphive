import { TrialText } from './trial-text';
import { ReactNode } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Coins,
  Lock,
  Maximize2,
  RotateCcw,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/core/i18n/navigation';
import { cn } from '@/shared/lib/utils';

/**
 * Building blocks shared by the home, tool and keyword pages, so every
 * page keeps the same grid, type scale and rhythm.
 */

export function Arrow({ className }: { className?: string }) {
  return (
    <ArrowRight
      aria-hidden
      strokeWidth={1.75}
      className={cn('btn-arrow size-4 shrink-0', className)}
    />
  );
}

/** Two-digit index shown in the section eyebrow, e.g. "02" */
export const pad = (n: number) => String(n).padStart(2, '0');

export function SectionHead({
  index,
  title,
  intro,
  className,
  children,
}: {
  index?: number;
  title: string;
  intro?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'section-head reveal flex flex-col items-start gap-3',
        className
      )}
    >
      <div className="max-w-[52ch]">
        {index !== undefined && (
          <p className="eyebrow mb-3 flex items-center gap-3" aria-hidden>
            <span className="text-text">{pad(index)}</span>
            <span className="bg-line-strong h-px w-10" />
          </p>
        )}
        <h2 className="display-md">{title}</h2>
      </div>
      {(intro || children) && (
        <div className="max-w-[66ch]">
          {intro && <p className="lede text-base md:text-lg">{intro}</p>}
          {children}
        </div>
      )}
    </div>
  );
}

export function Breadcrumbs({
  items,
}: {
  items: { name: string; href?: string }[];
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="text-text-sub flex flex-wrap items-center gap-1 text-sm">
        {items.map((item, i) => (
          <li key={item.name} className="flex items-center gap-1">
            {i > 0 && (
              <ChevronRight
                aria-hidden
                strokeWidth={1.5}
                className="size-3.5"
              />
            )}
            {item.href ? (
              <Link href={item.href} className="hover:text-text">
                {item.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-text">
                {item.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

const trust = [
  { key: 'private', Icon: Lock },
  { key: 'refund', Icon: RotateCcw },
  { key: 'size', Icon: Maximize2 },
  { key: 'once', Icon: Coins },
] as const;

/** Privacy, refund, size and payment promises under the tool */
export function TrustStrip({ className }: { className?: string }) {
  const t = useTranslations('apparel.tool');
  return (
    <ul
      className={cn(
        'border-line grid border-y sm:grid-cols-2 lg:grid-cols-4',
        className
      )}
    >
      {trust.map(({ key, Icon }, i) => (
        <li
          key={key}
          className={cn(
            'text-text-sub border-line flex items-start gap-3 py-4 text-sm leading-snug sm:px-5',
            i > 0 && 'border-t sm:border-t-0',
            i % 2 === 1 && 'sm:border-l',
            i >= 2 && 'sm:border-t lg:border-t-0',
            i === 2 && 'lg:border-l',
            i === 0 && 'sm:pl-0'
          )}
        >
          <Icon
            aria-hidden
            strokeWidth={1.5}
            className="text-text mt-0.5 size-4 shrink-0"
          />
          {t(`trust.${key}`)}
        </li>
      ))}
    </ul>
  );
}

/** Numbered steps laid out on a ruled line */
export function Steps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <ol className="mt-7 grid gap-6 md:mt-9 md:grid-cols-3 md:gap-8">
      {steps.map((step, i) => (
        <li
          key={step.title}
          className="reveal border-text relative border-t pt-6"
          style={{ animationRange: `entry ${i * 8}% entry ${55 + i * 8}%` }}
        >
          <span className="eyebrow text-text">{pad(i + 1)}</span>
          <h3 className="text-text mt-3 text-xl font-semibold tracking-tight">
            {step.title}
          </h3>
          <p className="text-text-sub mt-2 max-w-[38ch]">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}

/** Short points in columns, each under a hairline */
export function Points({
  items,
  icons,
}: {
  items: {
    title: string;
    body: string;
    link?: { before?: string; anchor: string; after?: string; url: string };
  }[];
  icons?: ReactNode[];
}) {
  return (
    <div
      className={cn(
        'mt-12 grid gap-x-8 gap-y-10 md:mt-16',
        items.length === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'
      )}
    >
      {items.map((item) => (
        <div key={item.title} className="reveal border-line border-t pt-7">
          {icons?.[items.indexOf(item)]}
          <h3 className="text-text text-lg font-semibold tracking-tight">
            {item.title}
          </h3>
          <p className="text-text-sub mt-2">
            {item.body}
            {item.link && (
              <>
                {item.link.before}
                <Link href={item.link.url} className="link-u">
                  {item.link.anchor}
                </Link>
                {item.link.after}
              </>
            )}
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * Example pairs: a swipeable row on phones (so six cases do not make a
 * page of scrolling), a grid from `sm` up. Pass the grid columns.
 */
export function ExampleRail({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'scrollbar-hide -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:gap-x-6 sm:gap-y-10 sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:w-[84%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto',
        className
      )}
    >
      {children}
    </div>
  );
}

/** Heading on the left, paragraphs on the right; for long explanations */
export function SplitText({
  index,
  title,
  paragraphs,
  trialFallback,
  children,
}: {
  index?: number;
  title: string;
  paragraphs?: string[];
  trialFallback?: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-8">
      <div className="reveal lg:col-span-5">
        {index !== undefined && (
          <p className="eyebrow mb-3 flex items-center gap-3" aria-hidden>
            <span className="text-text">{pad(index)}</span>
            <span className="bg-line-strong h-px w-10" />
          </p>
        )}
        <h2 className="display-md lg:sticky lg:top-28">{title}</h2>
      </div>
      <div
        className={cn(
          'reveal max-w-[68ch] lg:col-span-6 lg:col-start-7',
          index !== undefined && 'lg:pt-9'
        )}
      >
        {paragraphs && (
          <div className="text-text-sub space-y-3 text-[1.0625rem] leading-relaxed">
            {paragraphs.map((p) => (
              <p key={p}>
                <TrialText text={p} fallback={trialFallback} />
              </p>
            ))}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function Section({
  className,
  children,
  id,
  tone = 'paper',
}: {
  className?: string;
  children: ReactNode;
  id?: string;
  tone?: 'paper' | 'sub' | 'night';
}) {
  return (
    <section
      id={id}
      className={cn(
        'section',
        tone === 'sub' && 'bg-bg-sub',
        tone === 'night' && 'bg-night text-night-text',
        className
      )}
    >
      <div className="shell">{children}</div>
    </section>
  );
}
