'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';

import { ApparelExample } from '@/config/apparel-examples';
import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { ExamplePair } from './example-pair';
import {
  backgroundOf,
  categoryOf,
  garmentCategories,
  garmentGroups,
} from './example-groups';
import { GarmentStages } from './garment-stages';
import dynamic from 'next/dynamic';
const ExampleViewer = dynamic(() =>
  import('./example-viewer').then((module) => module.ExampleViewer)
);

type ToolFilter = 'all' | ApparelExample['tool'];

const toolPaths = { ghost: '/ghost-mannequin', flatlay: '/flat-lay' };

/**
 * Every shot example with filters by result and by original photo. All
 * pairs are in the server HTML; the filters only hide cards.
 */
export function ExamplesGallery({ examples }: { examples: ApparelExample[] }) {
  const t = useTranslations('pages.examples');
  const te = useTranslations('apparel.example');
  const [batch, setBatch] = useState('all');
  const [tool, setTool] = useState<ToolFilter>('all');
  const [input, setInput] = useState<string>('all');
  const [background, setBackground] = useState('all');
  const [category, setCategory] = useState<string>('all');
  const [viewing, setViewing] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const reduce = useReducedMotion();
  const [ease, setEase] = useState<[number, number, number, number]>([
    0.22, 1, 0.36, 1,
  ]);
  useEffect(() => {
    const token = getComputedStyle(document.documentElement).getPropertyValue(
      '--ease'
    );
    const numbers = token.match(/[-+]?[0-9]*\.?[0-9]+/g)?.map(Number);
    if (numbers?.length === 4)
      setEase(numbers as [number, number, number, number]);
  }, []);
  const groups = garmentGroups(examples);
  const ti = useTranslations('pages.examples.interaction');

  // input types that exist for the chosen result
  const inputs = useMemo(
    () =>
      Array.from(
        new Set(
          examples
            .filter((e) => tool === 'all' || e.tool === tool)
            .map((e) => e.inputType)
        )
      ),
    [examples, tool]
  );
  const visible = examples.filter(
    (e) =>
      (batch === 'all' ||
        (batch === 'v3' ? e.batch === 'v3' : e.batch !== 'v3')) &&
      (tool === 'all' || e.tool === tool) &&
      (input === 'all' || e.inputType === input) &&
      (category === 'all' || categoryOf(e) === category) &&
      (background === 'all' || backgroundOf(e) === background)
  );

  const chip = (on: boolean) =>
    cn(
      'press min-h-10 h-auto rounded-lg px-4 py-2 text-sm font-medium',
      on ? 'bg-text text-card' : 'bg-bg-sub text-text hover:bg-line'
    );

  return (
    <>
      <fieldset
        className="mb-5 flex flex-wrap items-center gap-2"
        data-batch-filter
      >
        <legend className="eyebrow mb-2">{t('v3.filter')}</legend>
        {['all', 'v3', 'historical'].map((value) => (
          <Button
            key={value}
            variant="ghost"
            type="button"
            aria-pressed={batch === value}
            className={cn(chip(batch === value), 'min-h-11')}
            onClick={() => setBatch(value)}
          >
            {value === 'all' ? t('all') : t(`v3.${value}`)}
          </Button>
        ))}
      </fieldset>
      <div className="gallery-filters border-line bg-bg/95 flex flex-col gap-5 border-y py-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="eyebrow mb-2 w-full md:mr-2 md:mb-0 md:w-auto">
            {t('filter_tool')}
          </legend>
          {(['all', 'ghost', 'flatlay'] as const).map((value) => (
            <Button
              variant="ghost"
              key={value}
              type="button"
              aria-pressed={tool === value}
              onClick={() => {
                setTool(value);
                setInput('all');
              }}
              className={chip(tool === value)}
            >
              {value === 'all' ? t('all') : te(`output.${value}`)}
            </Button>
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="eyebrow mb-2 w-full md:mr-2 md:mb-0 md:w-auto">
            {t('filter_input')}
          </legend>
          {['all', ...inputs].map((value) => (
            <Button
              variant="ghost"
              key={value}
              type="button"
              aria-pressed={input === value}
              onClick={() => setInput(value)}
              className={chip(input === value)}
            >
              {value === 'all' ? t('all') : te(`input.${value}`)}
            </Button>
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="eyebrow mb-2 w-full">
            {t('filter_category')}
          </legend>
          {[
            'all',
            ...garmentCategories.filter((value) =>
              examples.some((e) => categoryOf(e) === value)
            ),
          ].map((value) => (
            <Button
              variant="ghost"
              type="button"
              key={value}
              aria-pressed={category === value}
              className={chip(category === value)}
              onClick={() => setCategory(value)}
            >
              {value === 'all' ? t('all') : t(`categories.${value}`)}
            </Button>
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="eyebrow mb-2 w-full">
            {t('filter_background')}
          </legend>
          {['all', 'white', 'lightgray', 'wood', 'linen'].map((value) => (
            <Button
              variant="ghost"
              type="button"
              key={value}
              aria-pressed={background === value}
              className={chip(background === value)}
              onClick={() => setBackground(value)}
            >
              {value === 'all' ? t('all') : t(`backgrounds.${value}`)}
            </Button>
          ))}
        </fieldset>
        <p
          className="eyebrow lg:col-span-2"
          aria-live="polite"
          aria-atomic="true"
        >
          {t('count', { count: visible.length })}
        </p>
      </div>

      {visible.length === 0 ? (
        <p className="text-text-sub py-16 text-center">{t('empty')}</p>
      ) : (
        <ul className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-6 lg:gap-x-8">
          {visible.map((example) => (
            <motion.li
              layout="position"
              transition={{ duration: reduce ? 0 : 0.3, ease }}
              key={example.id}
              className={
                example.batch === 'v3'
                  ? 'min-w-0 lg:col-span-3'
                  : 'min-w-0 lg:col-span-2'
              }
            >
              <button
                type="button"
                className="block w-full rounded-2xl text-left focus-visible:ring-2 focus-visible:ring-brand"
                aria-label={ti('open', { id: example.id })}
                onClick={(event) => {
                  opener.current = event.currentTarget;
                  setViewing(example.id);
                }}
              >
                <ExamplePair
                  example={example}
                  details
                  sizes={
                    example.batch === 'v3'
                      ? '(min-width: 1024px) 42vw, (min-width: 640px) 45vw, 92vw'
                      : '(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 92vw'
                  }
                />
              </button>
              <Link
                href={`${toolPaths[example.tool]}?inputType=${example.inputType}`}
                className="link-u mt-3 inline-block text-sm"
              >
                {t('try')}: {te(`output.${example.tool}`)}
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
      {groups.some(([, items]) =>
        items.some((item) => visible.includes(item))
      ) && (
        <section className="mt-16" aria-labelledby="same-garment-heading">
          <h2 id="same-garment-heading" className="display-md">
            {ti('same_garment')}
          </h2>
          <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {groups
              .filter(([, items]) =>
                items.some((item) => visible.includes(item))
              )
              .map(([id, items]) => (
                <GarmentStages key={id} id={id} examples={items} />
              ))}
          </div>
        </section>
      )}
      {viewing && visible.some((e) => e.id === viewing) && (
        <ExampleViewer
          examples={visible}
          index={visible.findIndex((e) => e.id === viewing)}
          onIndex={(index) => setViewing(visible[index].id)}
          onClose={() => {
            setViewing(null);
            requestAnimationFrame(() => opener.current?.focus());
          }}
        />
      )}
    </>
  );
}
