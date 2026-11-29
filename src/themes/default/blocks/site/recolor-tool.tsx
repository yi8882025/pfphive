'use client';
import { loadFollowupDraft, saveFollowupDraft } from './apparel-draft';
import { trackEvent as eventTrack } from '@/shared/lib/track';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Plus, UserRound, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { ProcessingMode, processingModes, upload } from '@/config/apparel';
import { isHexColor, recolorLimits, recolorPresets } from '@/config/recolor';
import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import { useAppContext } from '@/shared/contexts/app';
import { track } from '@/shared/lib/track';
import { cn } from '@/shared/lib/utils';

import {
  BaseJob,
  call,
  checkPicked,
  JobCard,
  knownErrors,
  ProgressPanel,
  SourcePanel,
  useJobs,
  useSource,
  useUploader,
} from './tool-kit';

type Color =
  | { id: string; kind: 'preset'; hex: string; preset: string }
  | { id: string; kind: 'custom'; hex: string }
  | { id: string; kind: 'swatch'; file: File; preview: string };
// a colour before it gets its list id
type NewColor = Color extends infer C
  ? C extends Color
    ? Omit<C, 'id'>
    : never
  : never;

interface Job extends BaseJob {
  label: string;
  hex: string;
  calibrated?: boolean;
}

/**
 * The clothes color changer: one garment photo (a finished result or an
 * upload), up to six colours from presets, a hex code or swatch photos,
 * one generated image per colour.
 */
export function RecolorTool() {
  const t = useTranslations('apparel.recolor');
  const tt = useTranslations('apparel.tool');
  const { user, setIsShowSignModal, fetchUserCredits } = useAppContext();

  const [colors, setColors] = useState<Color[]>([]);
  const [customHex, setCustomHex] = useState('#B5885A');
  const [keepPrint, setKeepPrint] = useState(true);
  const processingMode: ProcessingMode = 'standard';
  const [error, setError] = useState('');
  const [needsForce, setNeedsForce] = useState(false);
  const swatchInput = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);
  const sendPhoto = useUploader('recolor');
  const jobState = useJobs<Job>({
    onFailed: fetchUserCredits,
    extra: (state) => ({ calibrated: state.calibrated }),
  });
  const { jobs, busy, phase } = jobState;
  const sourceState = useSource({
    busy,
    onError: (code) => {
      setError(code);
      setNeedsForce(false);
    },
    onPicked: () => track('recolor_source_selected', {}),
  });
  const { source } = sourceState;
  const locale = useLocale();
  const persistDraft = () =>
    saveFollowupDraft('recolor', { source, colors, keepPrint });
  useEffect(() => {
    let active = true;
    void loadFollowupDraft('recolor').then(async (draft) => {
      if (
        !active ||
        !draft ||
        new URLSearchParams(window.location.search).has('from')
      )
        return;
      setColors(
        (draft.colors || []).map((c: Color) =>
          c.kind === 'swatch'
            ? { ...c, preview: URL.createObjectURL(c.file) }
            : c
        )
      );
      setKeepPrint(draft.keepPrint ?? true);
      nextId.current = 100;
      await sourceState.restore(draft.source);
    });
    return () => {
      active = false;
    };
  }, []);
  const purchaseHref = `/pricing?from=${encodeURIComponent((locale === 'en' ? '' : '/' + locale) + '/clothes-color-changer')}`;

  const credits = user?.credits?.remainingCredits;
  const cost = processingModes[processingMode].creditsPerImage * colors.length;
  const full = colors.length >= recolorLimits.maxColors;

  const colorLabel = (c: Color, index: number) =>
    c.kind === 'preset'
      ? t(`presets.${c.preset}`)
      : c.kind === 'custom'
        ? c.hex.toUpperCase()
        : t('swatch_item', {
            number:
              colors.filter((x, i) => x.kind === 'swatch' && i <= index)
                .length || 1,
          });

  const add = (color: NewColor) => {
    setError('');
    setColors((list) =>
      list.length >= recolorLimits.maxColors
        ? list
        : [...list, { ...color, id: `c${nextId.current++}` } as Color]
    );
  };

  const togglePreset = (preset: (typeof recolorPresets)[number]) => {
    const existing = colors.find(
      (c) => c.kind === 'preset' && c.preset === preset.id
    );
    if (existing) setColors((l) => l.filter((c) => c.id !== existing.id));
    else add({ kind: 'preset', hex: preset.hex, preset: preset.id });
  };

  const addCustom = () => {
    const hex = customHex.trim().startsWith('#')
      ? customHex.trim()
      : `#${customHex.trim()}`;
    if (!isHexColor(hex)) return setError('custom_invalid');
    add({ kind: 'custom', hex: hex.toUpperCase() });
  };

  const addSwatch = async (picked: File | null | undefined) => {
    if (!picked) return;
    const problem = await checkPicked(picked);
    if (problem) return setError(problem);
    add({ kind: 'swatch', file: picked, preview: URL.createObjectURL(picked) });
  };

  const remove = (id: string) =>
    setColors((list) => {
      const gone = list.find((c) => c.id === id);
      if (gone?.kind === 'swatch') URL.revokeObjectURL(gone.preview);
      return list.filter((c) => c.id !== id);
    });

  const run = async (force = false) => {
    if (busy) return;
    if (!source) return setError('no_source');
    if (!colors.length) return setError('no_colors');
    if (!user) {
      setError('sign_in');
      await persistDraft();
      setIsShowSignModal(true);
      return;
    }
    if (typeof credits === 'number' && credits < cost) {
      void eventTrack('paywall_hit', {
        tool: 'recolor',
        mode: processingMode,
        balance: user?.credits?.remainingCredits,
      });
      return setError('insufficient_credits');
    }
    setError('');
    setNeedsForce(false);
    const runNo = jobState.begin();
    track('recolor_clicked', { colors: colors.length });
    try {
      const sourceBody =
        source.kind === 'task'
          ? { taskId: source.taskId }
          : { inputKey: await sendPhoto(source.file) };
      const colorBodies = [];
      for (const c of colors) {
        colorBodies.push(
          c.kind === 'swatch'
            ? { swatchKey: await sendPhoto(c.file) }
            : { hex: c.hex }
        );
      }
      jobState.setPhase('starting');
      const data = await call('/api/apparel/recolor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: sourceBody,
          colors: colorBodies,
          keepPrint,
          processingMode,
          force,
        }),
      });
      fetchUserCredits();
      const started: Job[] = (
        data.jobs as { id: string | null; hex: string; error?: string }[]
      ).map((j, i) => ({
        key: `${Date.now()}-${i}`,
        id: j.id,
        hex: j.hex,
        label: colorLabel(colors[i], i),
        status: j.error || !j.id ? 'failed' : 'processing',
        original: source.url,
        run: runNo,
      }));
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({ block: 'start' })
      );
      await jobState.addAndPoll(started);
      track('recolor_finished', { colors: started.length });
    } catch (e: any) {
      const code = String(e?.message || 'generic');
      if (code === 'background_not_light') {
        setNeedsForce(true);
      } else if (code === 'auth_required') {
        await persistDraft();
        setIsShowSignModal(true);
        setError('sign_in');
      } else {
        setError(
          code === 'insufficient_credits' || knownErrors.includes(code)
            ? code
            : 'generic'
        );
      }
    } finally {
      jobState.end();
    }
  };

  const errorText = (code: string) =>
    code === 'insufficient_credits'
      ? tt.rich('insufficient', {
          link: (chunks) => (
            <Link
              href={purchaseHref}
              onClick={async (e) => {
                e.preventDefault();
                await persistDraft();
                window.location.assign(
                  `${locale === 'en' ? '' : '/' + locale}${purchaseHref}`
                );
              }}
              className="underline underline-offset-4"
            >
              {chunks}
            </Link>
          ),
        })
      : ['no_source', 'no_colors', 'custom_invalid', 'sign_in'].includes(code)
        ? t(`errors.${code}`)
        : tt(`errors.${code}`);

  return (
    <div className="grid gap-6 lg:grid-cols-12" data-recolor-tool>
      {/* 1. the garment */}
      <SourcePanel
        title={t('source_title')}
        hint={t('source_hint')}
        fromLabel={t('source_from_result')}
        busy={busy}
        state={sourceState}
      >
        <p className="text-text-sub mt-4 text-sm">
          {t.rich('ghost_first', {
            link: (chunks) => (
              <Link href="/ghost-mannequin" className="link-u">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </SourcePanel>

      {/* 2. the colours */}
      <section className="border-line bg-card rounded-2xl border p-4 md:p-5 lg:col-span-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-text text-base font-semibold">
            {t('colors_title', { max: recolorLimits.maxColors })}
          </h2>
          <span className="text-text-sub text-sm" aria-live="polite">
            {t('selected', {
              count: colors.length,
              max: recolorLimits.maxColors,
            })}
          </span>
        </div>

        <fieldset className="mt-4">
          <legend className="text-text text-sm font-medium">
            {t('swatch_label')}
          </legend>
          <p className="text-text-sub mt-1 text-sm">{t('swatch_hint')}</p>
          <input
            ref={swatchInput}
            type="file"
            accept={upload.mimeTypes.join(',')}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              void addSwatch(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Button
            variant="outline"
            className="mt-2"
            disabled={busy || full}
            onClick={() => swatchInput.current?.click()}
          >
            <Plus />
            {t('swatch_add')}
          </Button>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="text-text text-sm font-medium">
            {t('custom_label')}
          </legend>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="color"
              aria-label={t('custom_picker')}
              value={isHexColor(customHex) ? customHex : '#B5885A'}
              onChange={(e) => setCustomHex(e.target.value.toUpperCase())}
              className="border-line h-11 w-14 cursor-pointer rounded-lg border bg-transparent p-1"
            />
            <input
              type="text"
              inputMode="text"
              aria-label={t('custom_label')}
              value={customHex}
              maxLength={7}
              onChange={(e) => setCustomHex(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCustom()}
              className="border-line bg-card text-text h-11 w-32 rounded-lg border px-3 font-mono text-sm uppercase"
            />
            <Button
              variant="outline"
              disabled={busy || full}
              onClick={addCustom}
            >
              <Plus />
              {t('custom_add')}
            </Button>
          </div>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="text-text text-sm font-medium">
            {t('presets_label')}
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {recolorPresets.map((preset) => {
              const on = colors.some(
                (c) => c.kind === 'preset' && c.preset === preset.id
              );
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={on}
                  disabled={busy || (full && !on)}
                  onClick={() => togglePreset(preset)}
                  className={cn(
                    'border-line text-text press inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm disabled:opacity-50',
                    on && 'border-primary bg-primary/10'
                  )}
                >
                  <span
                    aria-hidden
                    className="size-4 rounded-full shadow-[inset_0_0_0_1px_rgba(31,35,40,0.18)]"
                    style={{ backgroundColor: preset.hex }}
                  />
                  {t(`presets.${preset.id}`)}
                </button>
              );
            })}
          </div>
        </fieldset>

        {colors.length > 0 && (
          <ul className="border-line mt-5 flex flex-wrap gap-2 border-t pt-4">
            {colors.map((c, i) => (
              <li
                key={c.id}
                className="bg-bg-sub text-text inline-flex items-center gap-2 rounded-full py-1 pr-1 pl-1.5 text-sm"
              >
                {c.kind === 'swatch' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.preview}
                    alt=""
                    className="size-7 rounded-full object-cover"
                  />
                ) : (
                  <span
                    aria-hidden
                    className="size-7 rounded-full shadow-[inset_0_0_0_1px_rgba(31,35,40,0.18)]"
                    style={{ backgroundColor: c.hex }}
                  />
                )}
                {colorLabel(c, i)}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(c.id)}
                  aria-label={t('remove', { color: colorLabel(c, i) })}
                  className="hover:bg-line flex size-8 items-center justify-center rounded-full"
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <label className="text-text mt-5 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={keepPrint}
            onChange={(e) => setKeepPrint(e.target.checked)}
            className="accent-primary mt-0.5 size-4"
          />
          {t('keep_print')}
        </label>

        <p className="text-text-sub mt-4 text-sm">
          {tt('processing.standard')} · {tt('processing.charge', { cost: 2 })}
        </p>

        <Button
          size="lg"
          className="mt-5 w-full sm:w-auto"
          disabled={busy}
          onClick={() => run()}
        >
          {busy
            ? tt(`stage.${phase === 'uploading' ? 'uploading' : 'processing'}`)
            : colors.length
              ? t('generate', { count: colors.length, cost })
              : t('generate_empty')}
        </Button>
        <p className="text-text-sub mt-3 text-sm">
          {tt('refund_line')}
          {typeof credits === 'number' && ` ${tt('balance', { credits })}`}
        </p>

        {error && (
          <p
            role="alert"
            className="text-warn-ink mt-4 flex items-start gap-2 text-sm"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorText(error)}</span>
          </p>
        )}

        {needsForce && (
          <div
            role="alert"
            className="border-line bg-bg-sub mt-4 rounded-xl border p-4"
          >
            <p className="text-text font-semibold">{t('bg_title')}</p>
            <p className="text-text-sub mt-1 text-sm">{t('bg_body')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/ghost-mannequin">{t('bg_ghost')}</Link>
              </Button>
              <Button variant="outline" onClick={() => run(true)}>
                {t('bg_continue')}
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* results */}
      <div ref={resultsRef} className="scroll-mt-24 lg:col-span-12">
        <ProgressPanel
          state={jobState}
          progressText={(done, total) => t('progress', { done, total })}
        />
        <p className="text-text-sub border-line bg-card rounded-xl border p-4 text-sm">
          {t('note')}
        </p>
        {jobs.length > 0 && (
          <>
            <h2 className="text-text mt-6 text-base font-semibold">
              {t('results_title')}
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {jobs.map((job) => (
                <JobCard
                  key={job.key}
                  job={job}
                  alt={t('result_alt', { color: job.label })}
                  failedText={t('failed')}
                  label={
                    <>
                      <span
                        aria-hidden
                        className="size-4 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(31,35,40,0.18)]"
                        style={{ backgroundColor: job.hex }}
                      />
                      <span className="truncate">{job.label}</span>
                    </>
                  }
                >
                  <p className="text-text-sub px-1 font-mono text-xs">
                    {job.hex}
                  </p>
                  {job.status === 'success' && job.calibrated === false && (
                    <p className="text-warn-ink mt-1 px-1 text-xs">
                      {t('not_calibrated')}
                    </p>
                  )}
                  {job.status === 'success' && job.id && (
                    <Link
                      href={`/ai-fashion-model?from=${job.id}`}
                      className="link-u mt-2 ml-1 inline-flex items-center gap-1.5 text-sm"
                    >
                      <UserRound className="size-4" strokeWidth={1.5} />
                      {tt('put_on_model')}
                    </Link>
                  )}
                </JobCard>
              ))}
            </ul>
            <p className="text-text-sub mt-3 text-sm">
              {t.rich('my_images', {
                link: (chunks) => (
                  <Link href="/my-images" className="link-u">
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
