'use client';
import { loadFollowupDraft, saveFollowupDraft } from './apparel-draft';
import { trackEvent as eventTrack } from '@/shared/lib/track';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { AspectRatio, ProcessingMode, processingModes } from '@/config/apparel';
import {
  Framing,
  framings,
  GarmentKind,
  garmentKinds,
  ModelBackground,
  modelBackgrounds,
  modelImage,
  onModelDefaults,
  onModelLimits,
  onModelRatios,
  OnModelSettings,
  Pose,
  poses,
  PresetModel,
  presetModels,
} from '@/config/onmodel';
import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import { useAppContext } from '@/shared/contexts/app';
import { track } from '@/shared/lib/track';
import { cn } from '@/shared/lib/utils';

import {
  BaseJob,
  call,
  JobCard,
  knownErrors,
  ProgressPanel,
  SourcePanel,
  useJobs,
  useSource,
  useUploader,
} from './tool-kit';

interface Job extends BaseJob {
  model: string;
  ratio: AspectRatio;
}

type Filter<T> = T | 'all';

const ratioClass: Record<string, string> = {
  '3:4': 'aspect-[3/4]',
  '4:5': 'aspect-[4/5]',
  '1:1': 'aspect-square',
};

/** A row of choice chips with one selected. */
function Chips<T extends string>({
  legend,
  options,
  value,
  label,
  onChange,
  disabled,
}: {
  legend: string;
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  onChange: (option: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="text-text text-sm font-medium">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={cn(
              'border-line text-text press min-h-11 rounded-full border px-3.5 text-sm disabled:opacity-50',
              value === option && 'border-primary bg-primary/10'
            )}
          >
            {label(option)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * AI fashion model: one garment image (a finished result or an upload),
 * up to four preset models, one on-model photo per model.
 */
export function OnModelTool() {
  const t = useTranslations('apparel.onmodel');
  const tt = useTranslations('apparel.tool');
  const { user, setIsShowSignModal, fetchUserCredits } = useAppContext();

  const [models, setModels] = useState<string[]>([]);
  const [gender, setGender] = useState<Filter<PresetModel['gender']>>('all');
  const [age, setAge] = useState<Filter<PresetModel['age']>>('all');
  const [body, setBody] = useState<Filter<PresetModel['body']>>('all');
  const [settings, setSettings] = useState<OnModelSettings>(onModelDefaults);
  const processingMode: ProcessingMode = 'standard';
  const [error, setError] = useState('');
  const resultsRef = useRef<HTMLDivElement>(null);
  const sendPhoto = useUploader('onmodel');
  const jobState = useJobs<Job>({ onFailed: fetchUserCredits });
  const { jobs, busy } = jobState;
  const sourceState = useSource({
    busy,
    onError: setError,
    onPicked: () => track('onmodel_source_selected', {}),
  });
  const { source } = sourceState;
  const locale = useLocale();
  const persistDraft = () =>
    saveFollowupDraft('onmodel', { source, models, settings });
  useEffect(() => {
    let active = true;
    void loadFollowupDraft('onmodel').then(async (draft) => {
      if (
        !active ||
        !draft ||
        new URLSearchParams(window.location.search).has('from')
      )
        return;
      setModels(draft.models || []);
      if (draft.settings) setSettings(draft.settings);
      await sourceState.restore(draft.source);
    });
    return () => {
      active = false;
    };
  }, []);
  const purchaseHref = `/pricing?from=${encodeURIComponent((locale === 'en' ? '' : '/' + locale) + '/ai-fashion-model')}`;

  const credits = user?.credits?.remainingCredits;
  const cost = processingModes[processingMode].creditsPerImage * models.length;
  const full = models.length >= onModelLimits.maxModels;
  const set = <K extends keyof OnModelSettings>(
    key: K,
    value: OnModelSettings[K]
  ) => setSettings((s) => ({ ...s, [key]: value }));

  const modelLabel = (id: string) => {
    const m = presetModels.find((x) => x.id === id);
    if (!m) return id;
    const who =
      m.age === 'kid'
        ? t(m.gender === 'female' ? 'who.girl' : 'who.boy')
        : t(m.gender === 'female' ? 'who.woman' : 'who.man');
    const ageText =
      m.age === 'kid' ? t('years', { years: m.years! }) : t(`age.${m.age}`);
    return [who, ageText, m.body === 'plus' ? t('body.plus') : '']
      .filter(Boolean)
      .join(' · ');
  };

  const visible = presetModels.filter(
    (m) =>
      (gender === 'all' || m.gender === gender) &&
      (age === 'all' || m.age === age) &&
      (body === 'all' || m.body === body)
  );

  const toggle = (id: string) =>
    setModels((list) =>
      list.includes(id)
        ? list.filter((x) => x !== id)
        : list.length >= onModelLimits.maxModels
          ? list
          : [...list, id]
    );

  const run = async () => {
    if (busy) return;
    if (!source) return setError('no_source');
    if (!models.length) return setError('no_models');
    if (!user) {
      setError('sign_in');
      await persistDraft();
      setIsShowSignModal(true);
      return;
    }
    if (typeof credits === 'number' && credits < cost) {
      void eventTrack('paywall_hit', {
        tool: 'onmodel',
        mode: processingMode,
        balance: user?.credits?.remainingCredits,
      });
      return setError('insufficient_credits');
    }
    setError('');
    const runNo = jobState.begin();
    track('onmodel_clicked', { models: models.length, ...settings });
    try {
      const sourceBody =
        source.kind === 'task'
          ? { taskId: source.taskId }
          : { inputKey: await sendPhoto(source.file) };
      jobState.setPhase('starting');
      const data = await call('/api/apparel/onmodel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: sourceBody,
          models,
          settings,
          processingMode,
        }),
      });
      fetchUserCredits();
      const started: Job[] = (
        data.jobs as { id: string | null; model: string; error?: string }[]
      ).map((j, i) => ({
        key: `${Date.now()}-${i}`,
        id: j.id,
        model: j.model,
        ratio: settings.aspectRatio,
        status: j.error || !j.id ? 'failed' : 'processing',
        original: source.url,
        run: runNo,
      }));
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({ block: 'start' })
      );
      await jobState.addAndPoll(started);
      track('onmodel_finished', { models: started.length });
    } catch (e: any) {
      const code = String(e?.message || 'generic');
      if (code === 'auth_required') {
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
      : ['no_source', 'no_models', 'sign_in'].includes(code)
        ? t(`errors.${code}`)
        : tt(`errors.${code}`);

  return (
    <div className="grid gap-6 lg:grid-cols-12" data-onmodel-tool>
      <SourcePanel
        title={t('source_title')}
        hint={t('source_hint')}
        fromLabel={t('source_from_result')}
        busy={busy}
        state={sourceState}
      >
        <Chips<GarmentKind>
          legend={t('garment.legend')}
          options={garmentKinds}
          value={settings.garment}
          label={(o) => t(`garment.${o}`)}
          onChange={(o) => set('garment', o)}
          disabled={busy}
        />
        <p className="text-text-sub mt-2 text-sm">{t('garment.note')}</p>
      </SourcePanel>

      <section className="border-line bg-card rounded-2xl border p-4 md:p-5 lg:col-span-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-text text-base font-semibold">
            {t('models_title', { max: onModelLimits.maxModels })}
          </h2>
          <span className="text-text-sub text-sm" aria-live="polite">
            {t('selected', {
              count: models.length,
              max: onModelLimits.maxModels,
            })}
          </span>
        </div>

        <div className="mt-1 grid gap-x-6 sm:grid-cols-3">
          <Chips<Filter<PresetModel['gender']>>
            legend={t('filter.gender')}
            options={['all', 'female', 'male']}
            value={gender}
            label={(o) => (o === 'all' ? t('filter.all') : t(`gender.${o}`))}
            onChange={setGender}
          />
          <Chips<Filter<PresetModel['age']>>
            legend={t('filter.age')}
            options={['all', 'kid', '20s', '35', '55']}
            value={age}
            label={(o) => (o === 'all' ? t('filter.all') : t(`age.${o}`))}
            onChange={setAge}
          />
          <Chips<Filter<PresetModel['body']>>
            legend={t('filter.body')}
            options={['all', 'standard', 'plus']}
            value={body}
            label={(o) => (o === 'all' ? t('filter.all') : t(`body.${o}`))}
            onChange={setBody}
          />
        </div>

        <ul
          className="mt-4 grid max-h-[420px] grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6"
          aria-label={t('models_title', { max: onModelLimits.maxModels })}
        >
          {visible.map((m) => {
            const on = models.includes(m.id);
            return (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={busy || (full && !on)}
                  onClick={() => toggle(m.id)}
                  title={modelLabel(m.id)}
                  className={cn(
                    'bg-bg-sub relative block aspect-[3/4] w-full overflow-hidden rounded-lg ring-offset-2 focus-visible:ring-2 focus-visible:ring-(--brand) disabled:opacity-50',
                    on && 'ring-primary ring-2'
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={modelImage(m.id)}
                    alt={modelLabel(m.id)}
                    loading="lazy"
                    className="h-full w-full object-cover object-top"
                  />
                  {on && (
                    <span className="bg-primary text-primary-foreground absolute top-1 right-1 flex size-5 items-center justify-center rounded-full">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {models.some(
          (id) => presetModels.find((m) => m.id === id)?.age === 'kid'
        ) && <p className="text-text-sub mt-3 text-sm">{t('kid_note')}</p>}

        <div className="border-line mt-5 grid gap-x-6 border-t pt-1 sm:grid-cols-2">
          <div>
            <Chips<Framing>
              legend={t('framing.legend')}
              options={framings}
              value={settings.framing}
              label={(o) => t(`framing.${o}`)}
              onChange={(o) => set('framing', o)}
              disabled={busy}
            />
            <p className="text-text-sub mt-2 text-xs">{t('framing.note')}</p>
          </div>
          <Chips<Pose>
            legend={t('pose.legend')}
            options={poses}
            value={settings.pose}
            label={(o) => t(`pose.${o}`)}
            onChange={(o) => set('pose', o)}
            disabled={busy}
          />
          <Chips<ModelBackground>
            legend={t('background.legend')}
            options={modelBackgrounds}
            value={settings.background}
            label={(o) => t(`background.${o}`)}
            onChange={(o) => set('background', o)}
            disabled={busy}
          />
          <Chips<AspectRatio>
            legend={tt('legend.ratio')}
            options={onModelRatios}
            value={settings.aspectRatio}
            label={(o) => o}
            onChange={(o) => set('aspectRatio', o)}
            disabled={busy}
          />
        </div>

        <p className="text-text-sub mt-4 text-sm">
          {tt('processing.standard')} · {tt('processing.charge', { cost: 2 })}
        </p>

        <Button
          size="lg"
          className="mt-5 w-full sm:w-auto"
          disabled={busy}
          onClick={run}
        >
          {busy
            ? tt(
                `stage.${jobState.phase === 'uploading' ? 'uploading' : 'processing'}`
              )
            : models.length
              ? t('generate', { count: models.length, cost })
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
      </section>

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
                  aspect={ratioClass[job.ratio]}
                  alt={t('result_alt', { model: modelLabel(job.model) })}
                  failedText={t('failed')}
                  label={
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={modelImage(job.model)}
                        alt=""
                        className="size-6 shrink-0 rounded-full object-cover object-top"
                      />
                      <span className="truncate">{modelLabel(job.model)}</span>
                    </>
                  }
                />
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
