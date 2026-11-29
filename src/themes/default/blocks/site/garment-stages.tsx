'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ApparelExample } from '@/config/apparel-examples';
import { cn } from '@/shared/lib/utils';
import { useExampleText } from './example-pair';
import { FillImage } from './fill-image';

export function GarmentStages({
  examples,
  id,
}: {
  examples: ApparelExample[];
  id: string;
}) {
  const t = useTranslations('pages.examples.interaction');
  const ghost = examples.find(
    (e) => e.tool === 'ghost' && (!e.view || e.view === 'front')
  )!;
  const flat = examples.find((e) => e.tool === 'flatlay')!;
  const back = examples.find((e) => e.view === 'back');
  const angle = examples.find((e) => e.view === 'angle');
  const text = useExampleText(ghost);
  const stages = [
    {
      key: 'original',
      src: ghost.before!,
      label: t('original'),
      example: undefined,
    },
    { key: 'ghost', src: ghost.after!, label: t('ghost'), example: ghost },
    { key: 'flatlay', src: flat.after!, label: t('flatlay'), example: flat },
    ...(angle
      ? [{ key: 'angle', src: angle.after!, label: t('angle'), example: angle }]
      : []),
    ...(back
      ? [{ key: 'back', src: back.after!, label: t('back'), example: back }]
      : []),
  ];
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const choose = (index: number) => {
    setPrevious(active);
    setActive(index);
  };
  const touch = useRef<{ x: number; y: number } | null>(null);
  const notes = useTranslations('apparel.example');
  const step = (delta: number) =>
    choose((active + delta + stages.length) % stages.length);
  const current = stages[active].example;
  const currentText = useExampleText(current || ghost);
  return (
    <figure className="min-w-0" data-garment-group={id}>
      <div
        className="border-line bg-card relative aspect-square touch-pan-y overflow-hidden rounded-2xl border"
        onTouchStart={(event) => {
          touch.current = {
            x: event.touches[0].clientX,
            y: event.touches[0].clientY,
          };
        }}
        onTouchEnd={(event) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const dx = event.changedTouches[0].clientX - start.x;
          const dy = event.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy))
            step(dx < 0 ? 1 : -1);
        }}
      >
        {stages.map(
          (stage, index) =>
            (index === active || index === previous) && (
              <div
                key={stage.key}
                aria-hidden={index !== active}
                className="absolute inset-0 transition-opacity duration-300 ease-(--ease) motion-reduce:transition-none"
                style={{ opacity: active === index ? 1 : 0 }}
              >
                <FillImage
                  src={stage.src}
                  alt={`${text.garment}: ${stage.label}`}
                  sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                  className="object-contain"
                />
              </div>
            )
        )}
      </div>
      <div
        role="group"
        aria-label={t('stages')}
        className="mt-3 flex flex-wrap gap-2"
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
            return;
          event.preventDefault();
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? stages.length - 1
                : (active +
                    (event.key === 'ArrowRight' ? 1 : -1) +
                    stages.length) %
                  stages.length;
          choose(next);
          event.currentTarget
            .querySelectorAll<HTMLButtonElement>('button')
            [next]?.focus();
        }}
      >
        {stages.map((stage, index) => (
          <button
            key={stage.key}
            type="button"
            aria-pressed={active === index}
            onClick={() => choose(index)}
            className={cn(
              'btn btn-quiet min-h-11 px-3 text-sm',
              active === index && 'bg-text text-card'
            )}
          >
            {stage.label}
          </button>
        ))}
      </div>
      <figcaption className="mt-3 text-sm" aria-live="polite">
        <span className="eyebrow">{id}</span>{' '}
        <span>{current ? currentText.point : text.garment}</span>
        {current && currentText.mode && (
          <span className="text-text-sub mt-1 block">{currentText.mode}</span>
        )}
        {current?.note && (
          <span className="text-text-sub mt-1 block">
            {notes(`notes.${current.note}`)}
          </span>
        )}
        {current?.attempt && (
          <span className="text-text-sub mt-1 block">
            {notes('attempt', { n: current.attempt })}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
