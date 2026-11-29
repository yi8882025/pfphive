'use client';

import Image from 'next/image';
import { Pause, Play } from 'lucide-react';
import { CSSProperties, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ApparelExample } from '@/config/apparel-examples';
import { cn } from '@/shared/lib/utils';
import { categoryOf, garmentGroups } from './example-groups';
import { useExampleText } from './example-pair';
import { FillImage } from './fill-image';

type Stage = 0 | 1 | 2;

// how long each stage stays on screen while playing; the ghost stage
// includes the 1.1 s scan that reveals it
const DURATION: Record<Stage, number> = { 0: 1800, 1: 3400, 2: 3000 };

function setOf(examples: ApparelExample[]) {
  return {
    ghost: examples.find(
      (e) => e.tool === 'ghost' && (!e.view || e.view === 'front')
    )!,
    flat: examples.find((e) => e.tool === 'flatlay')!,
  };
}

/**
 * One garment: the input photo, the ghost result revealed by a left to
 * right scan (two opposite translations, so only transform animates) and
 * the flat lay fading in on top.
 */
function GarmentStack({
  examples,
  stage,
  animate,
  priority,
}: {
  examples: ApparelExample[];
  stage: Stage;
  animate: boolean;
  priority: boolean;
}) {
  const { ghost, flat } = setOf(examples);
  const ghostText = useExampleText(ghost);
  const flatText = useExampleText(flat);
  const wipe = animate ? 'transform 1100ms var(--ease)' : 'none';
  const image = (
    src: string,
    alt: string,
    fit: 'cover' | 'contain',
    first = false
  ) => (
    <FillImage
      width={820}
      height={1024}
      src={src}
      alt={alt}
      priority={first}
      fetchPriority={first ? 'high' : undefined}
      loading={first ? undefined : 'eager'}
      sizes="(min-width: 1024px) 30vw, 90vw"
      className={fit === 'cover' ? 'object-cover' : 'object-contain'}
    />
  );
  return (
    <>
      {image(ghost.before!, ghostText.beforeAlt, 'cover', priority)}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          transform: `translateX(${stage >= 1 ? 0 : -100}%)`,
          transition: wipe,
        }}
      >
        <div
          className="bg-card absolute inset-0"
          style={{
            transform: `translateX(${stage >= 1 ? 0 : 100}%)`,
            transition: wipe,
          }}
        >
          {image(ghost.after!, ghostText.afterAlt, 'contain')}
        </div>
      </div>
      {stage === 1 && animate && <span aria-hidden className="hero-scan" />}
      <div
        className="bg-card absolute inset-0"
        style={{
          opacity: stage === 2 ? 1 : 0,
          transition: animate ? 'opacity 700ms var(--ease)' : 'none',
        }}
      >
        {image(flat.after!, flatText.afterAlt, 'contain')}
      </div>
    </>
  );
}

function Notes({
  groups,
  active,
  stage,
}: {
  groups: [string, ApparelExample[]][];
  active: number;
  stage: Stage;
}) {
  const te = useTranslations('apparel.example');
  // every note sits in the same grid cell, so the caption keeps the
  // height of the longest one and the page never shifts while it plays
  const items = [
    { key: 'caption', text: te('hero_caption'), on: stage === 0 },
    ...groups.flatMap(([, examples], index) => {
      const { ghost, flat } = setOf(examples);
      return [
        { key: ghost.id, example: ghost, on: index === active && stage === 1 },
        { key: flat.id, example: flat, on: index === active && stage === 2 },
      ];
    }),
  ];
  return (
    <div className="hero-caption mt-3 grid text-xs leading-relaxed">
      {items.map((item) => (
        <p
          key={item.key}
          aria-hidden={!item.on}
          className="transition-opacity duration-300 ease-(--ease) motion-reduce:transition-none [grid-area:1/1]"
          style={{ opacity: item.on ? 1 : 0 }}
        >
          {'example' in item ? <NoteText example={item.example!} /> : item.text}
        </p>
      ))}
    </div>
  );
}

function NoteText({ example }: { example: ApparelExample }) {
  const text = useExampleText(example);
  return <>{text.note || text.point}</>;
}

export function HeroCompare({ examples }: { examples: ApparelExample[] }) {
  const te = useTranslations('apparel.example');
  const t = useTranslations('pages.examples.interaction');
  const categories = useTranslations('pages.examples.categories');
  const groups = garmentGroups(examples);
  const [active, setActive] = useState(0);
  const [stage, setStage] = useState<Stage>(0);
  // the garment fading out keeps the stage it was showing
  const [previous, setPrevious] = useState<{ index: number; stage: Stage }>();
  // stage changes animate; a garment arriving shows its stage at once
  const [animate, setAnimate] = useState(false);
  const [mounted, setMounted] = useState<number[]>([0]);
  const [playing, setPlaying] = useState(true);
  // a stage or garment chosen by hand stays put until play is pressed
  const [picked, setPicked] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const figure = useRef<HTMLElement>(null);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReduced(query.matches);
      // without motion, open on the ghost result instead of the input
      if (query.matches) setStage((s) => (s === 0 ? 1 : s));
    };
    apply();
    query.addEventListener('change', apply);
    const io = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting)
    );
    if (figure.current) io.observe(figure.current);
    return () => {
      query.removeEventListener('change', apply);
      io.disconnect();
    };
  }, []);

  // load the next garment while the current one plays
  useEffect(() => {
    if (stage < 1) return;
    const next = (active + 1) % groups.length;
    setMounted((m) => (m.includes(next) ? m : [...m, next]));
  }, [stage, active, groups.length]);

  const running = playing && !hovered && visible && !reduced;

  const showGarment = (index: number, nextStage: Stage) => {
    setMounted((m) => (m.includes(index) ? m : [...m, index]));
    if (index !== active) {
      setPrevious({ index: active, stage });
      setActive(index);
      setAnimate(false);
    } else {
      setAnimate(!reduced);
    }
    setStage(nextStage);
  };

  const advance = () => {
    if (stage < 2) {
      setAnimate(true);
      setStage((stage + 1) as Stage);
    } else {
      showGarment((active + 1) % groups.length, 0);
    }
  };

  const stageLabels = [
    {
      title: te('stage_original'),
      sub: te(`input.${setOf(groups[active][1]).ghost.inputType}`),
    },
    { title: te('output.ghost') },
    { title: te('output.flatlay') },
  ];

  return (
    <figure
      ref={figure}
      className="hero-showcase"
      data-hero-comparison
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHovered(false);
      }}
    >
      <div className="hero-showcase-head">
        <span className="eyebrow">{te('same_photo')}</span>
        {!reduced && (
          <button
            type="button"
            onClick={() => {
              setPlaying(!playing);
              setPicked(false);
            }}
            aria-label={te(playing ? 'autoplay_pause' : 'autoplay_play')}
            className="text-night-sub hover:text-night-text focus-visible:ring-brand -m-2 flex size-11 items-center justify-center rounded-full focus-visible:ring-2"
          >
            {playing ? (
              <Pause strokeWidth={1.5} className="size-4" />
            ) : (
              <Play strokeWidth={1.5} className="size-4" />
            )}
          </button>
        )}
      </div>

      <div className="hero-stage-layout">
        <div className="bg-card relative isolate aspect-[4/5] overflow-hidden rounded-xl">
          {groups.map(([id, items], index) =>
            mounted.includes(index) ? (
              <div
                key={id}
                aria-hidden={index !== active}
                className="absolute inset-0 transition-opacity duration-500 ease-(--ease) motion-reduce:transition-none"
                style={{
                  opacity: index === active ? 1 : 0,
                  zIndex: index === active ? 1 : 0,
                }}
              >
                <GarmentStack
                  examples={items}
                  stage={
                    index === active
                      ? stage
                      : previous?.index === index
                        ? previous.stage
                        : 0
                  }
                  animate={index === active && animate && !reduced}
                  priority={index === 0}
                />
              </div>
            ) : null
          )}
          <span className="eyebrow bg-card/95 text-text pointer-events-none absolute top-3 left-3 z-10 rounded-full px-2.5 py-1 text-[0.6875rem]">
            {stage === 0 ? stageLabels[0].sub : stageLabels[stage].title}
          </span>
        </div>

        <div className="hero-rail">
          <div
            role="group"
            aria-label={te('choose_stage')}
            data-hero-stages
            className="hero-stages"
          >
            {stageLabels.map((label, index) => {
              const done = index < stage;
              const current = index === stage;
              return (
                <button
                  key={index}
                  type="button"
                  aria-pressed={current}
                  onClick={() => {
                    setPlaying(false);
                    setPicked(true);
                    showGarment(active, index as Stage);
                  }}
                  className={cn(
                    'hero-stage focus-visible:ring-brand focus-visible:ring-2',
                    current && 'is-current'
                  )}
                >
                  <span className="hero-stage-label">
                    {label.title}
                    {label.sub && (
                      <span className="hero-stage-sub">{label.sub}</span>
                    )}
                  </span>
                  <span aria-hidden className="hero-progress">
                    <span
                      key={`${active}-${stage}-${index}`}
                      className={cn(
                        current
                          ? picked || reduced
                            ? 'is-full'
                            : 'is-playing'
                          : done && 'is-full'
                      )}
                      style={
                        {
                          '--dur': `${DURATION[index as Stage]}ms`,
                          animationPlayState: running ? 'running' : 'paused',
                        } as CSSProperties
                      }
                      onAnimationEnd={current ? advance : undefined}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label={t('choose_garment')}
            data-hero-thumbnails
            className="hero-thumbs"
            onKeyDown={(event) => {
              if (
                !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
              )
                return;
              event.preventDefault();
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? groups.length - 1
                    : (active +
                        (event.key === 'ArrowRight' ? 1 : -1) +
                        groups.length) %
                      groups.length;
              setPlaying(false);
              setPicked(true);
              showGarment(next, stage);
              event.currentTarget
                .querySelectorAll<HTMLButtonElement>('button')
                [next]?.focus();
            }}
          >
            {groups.map(([id, items], index) => (
              <button
                type="button"
                key={id}
                aria-pressed={active === index}
                aria-label={`${categories(categoryOf(items[0]))} ${id}`}
                onClick={() => {
                  setPlaying(false);
                  setPicked(true);
                  showGarment(index, stage);
                }}
                className={cn(
                  'bg-card min-h-11 rounded-lg p-1 opacity-60 transition-opacity duration-300 ease-(--ease) hover:opacity-100 focus-visible:ring-brand focus-visible:ring-2',
                  active === index && 'ring-primary opacity-100 ring-2'
                )}
              >
                <Image
                  src={items[0].before!}
                  alt=""
                  width={44}
                  height={44}
                  sizes="44px"
                  className="aspect-square h-auto w-full rounded object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      <Notes groups={groups} active={active} stage={stage} />
    </figure>
  );
}
