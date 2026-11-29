'use client';

import { PhoneTransfer } from './phone-transfer';
import { ImageDownload, TrialDownloadNotice } from './image-download';
import { track, trackEvent } from '@/shared/lib/track';

import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Palette,
  UserRound,
  ImageUp,
  Plus,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { TrialText, useTrialCredits } from './trial-text';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { StarterPurchase } from './starter-purchase';

import {
  ApparelSettings,
  ApparelTool as ToolName,
  AspectRatio,
  aspectRatios,
  Background,
  canvasSize,
  InputType,
  paddings,
  parseSettings,
  ReferenceKind,
  referenceKinds,
  toolConfigs,
  ProcessingMode,
  processingModes,
  upload,
} from '@/config/apparel';
import { Link } from '@/core/i18n/navigation';
import { useAppContext } from '@/shared/contexts/app';
import { cn } from '@/shared/lib/utils';

import { Button } from '@/shared/components/ui/button';

import { StudioCanvas } from './studio-canvas';
import { ApparelBatch } from './apparel-batch';
import { prepareUpload } from './apparel-upload';
import { clearDraft, loadDraft, saveDraft } from './apparel-draft';
import { useApparelCooldown } from '@/shared/hooks/use-apparel-cooldown';
import { ApparelRateNotice } from './apparel-rate-notice';

// server error codes the tool knows how to explain
const errorCodes = [
  'upload_type',
  'upload_size',
  'upload_small',
  'upload_invalid',
  'upload_failed',
  'rate_limited',
  'generation_unavailable',
  'reservation_expired',
  'failed',
  'generic',
];

type Stage = 'idle' | 'uploading' | 'processing' | 'finishing' | 'done';

// progress bar targets per stage; the bar eases towards them
const stageTarget: Record<Stage, number> = {
  idle: 0,
  uploading: 0.2,
  processing: 0.85,
  finishing: 0.97,
  done: 1,
};

const POLL_MS = 2500;

// hosting platforms cap request bodies (4.5 MB on Vercel), so photos are
// resized in the browser first; 3072 px is above the 2048 px short-edge output

const POLL_LIMIT_MS = 11 * 60 * 1000;

// what each background looks like, shown next to its name
const backgroundSwatch: Record<Background, React.CSSProperties> = {
  white: { backgroundColor: '#ffffff' },
  lightgray: { backgroundColor: '#f2f2f2' },
  wood: { backgroundColor: '#D9BF97' },
  linen: { backgroundColor: '#E8E0D1' },
};

function Swatch({ background }: { background: Background }) {
  return (
    <span
      aria-hidden
      className="size-4 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(31,35,40,0.14)]"
      style={backgroundSwatch[background]}
    />
  );
}

// a small frame drawn at the chosen aspect ratio
function RatioIcon({ ratio }: { ratio: AspectRatio }) {
  const [w, h] = ratio.split(':').map(Number);
  const scale = 14 / Math.max(w, h);
  return (
    <span aria-hidden className="flex size-4 items-center justify-center">
      <span
        className="border-current rounded-[2px] border-[1.5px]"
        style={{ width: w * scale, height: h * scale }}
      />
    </span>
  );
}

const settingsKey = (tool: ToolName) => `apparel-settings-${tool}`;

interface Result {
  canDownload?: boolean;
  id: string;
  url: string;
  width: number;
  height: number;
  background: Background;
}

// checks a picked file before it is used; returns an error code or ''
function checkPicked(picked: File): Promise<string> {
  if (!upload.mimeTypes.includes(picked.type)) {
    return Promise.resolve('upload_type');
  }
  if (picked.size > upload.maxBytes) return Promise.resolve('upload_size');
  // quick size check in the browser; the server checks again
  return new Promise((resolve) => {
    const url = URL.createObjectURL(picked);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(
        Math.min(img.naturalWidth, img.naturalHeight) < upload.minShortSide
          ? 'upload_small'
          : ''
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve('upload_type');
    };
    img.src = url;
  });
}

// an optional extra photo of the same garment (inside of the collar,
// another angle): a small slot with a thumbnail once a photo is picked
function ReferenceSlot({
  label,
  hint,
  illustration,
  file,
  onPick,
  onRemove,
  removeLabel,
  disabled,
}: {
  label: string;
  hint: string;
  illustration: string;
  file: File | null;
  onPick: (file: File | undefined) => void;
  onRemove: () => void;
  removeLabel: string;
  disabled?: boolean;
}) {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="flex items-center gap-3">
      {preview ? (
        <span className="relative shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt={label}
            className="border-line size-14 rounded-lg border bg-[#faf8f4] object-cover"
          />
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            aria-label={removeLabel}
            className="bg-text text-card absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-(--brand) focus-visible:outline-none disabled:opacity-50"
          >
            <X strokeWidth={2.5} className="size-3" />
          </button>
        </span>
      ) : (
        <label
          className={cn(
            'border-line-strong text-text-sub hover:border-text hover:text-text flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-dashed transition-colors has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-(--brand)',
            disabled && 'pointer-events-none opacity-50'
          )}
        >
          <input
            type="file"
            accept={upload.mimeTypes.join(',')}
            className="sr-only"
            disabled={disabled}
            aria-label={label}
            onChange={(e) => {
              onPick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <img
            src={illustration}
            alt=""
            width={160}
            height={160}
            className="size-14 rounded-lg object-cover"
          />
        </label>
      )}
      <span className="min-w-0 text-sm">
        <span className="text-text block font-medium">{label}</span>
        <span className="text-text-sub block">{hint}</span>
      </span>
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  labels,
  onChange,
  disabled,
  icon,
}: {
  label: string;
  value: T;
  options: T[];
  labels: (option: T) => string;
  onChange: (v: T) => void;
  disabled?: boolean;
  icon?: (option: T) => ReactNode;
}) {
  if (options.length < 2) return null;
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="text-text mb-2.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const on = value === option;
          return (
            <Button
              variant="outline"
              key={option}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(option)}
              className={cn(
                'studio-option inline-flex min-h-10 h-auto items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50',
                on ? 'bg-text text-card' : 'bg-bg-sub text-text hover:bg-line'
              )}
            >
              {icon?.(option)}
              {labels(option)}
              {on && (
                <Check
                  aria-hidden
                  strokeWidth={2}
                  className="fade-in -mr-0.5 size-3.5"
                />
              )}
            </Button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ApparelTool({
  tool,
  generateLabel,
  signInCopy,
  limitNote,
  inputNotes = {},
  preset,
}: {
  tool: ToolName;
  generateLabel: string;
  signInCopy: string;
  // short version of the limits copy, shown under the result buttons
  limitNote: string;
  inputNotes?: Partial<Record<InputType, string>>;
  // keyword pages start from the settings their visitors searched for
  preset?: Partial<ApparelSettings>;
}) {
  const t = useTranslations('apparel.tool');
  const trialCredits = useTrialCredits();
  const locale = useLocale();
  const pathname = usePathname();
  const config = toolConfigs[tool];
  const { user, setIsShowSignModal, fetchUserCredits } = useAppContext();

  const [processingMode, setProcessingMode] =
    useState<ProcessingMode>('standard');
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [batchBusy, setBatchBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [settings, setSettings] = useState<ApparelSettings>(
    () => parseSettings(tool, preset) ?? config.defaults
  );
  const [stage, setStage] = useState<Stage>('idle');
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string>('');
  const [draftNotice, setDraftNotice] = useState<
    'restored' | 'unavailable' | ''
  >('');
  const {
    cooldown,
    seconds: retrySeconds,
    capture: captureCooldown,
  } = useApparelCooldown();
  const [result, setResult] = useState<Result | null>(null);
  const [versions, setVersions] = useState<Result[]>([]);
  const [dragging, setDragging] = useState(false);
  const [references, setReferences] = useState<
    Partial<Record<ReferenceKind, File>>
  >({});
  // uploaded keys are reused by Try again, so a photo is not sent twice
  const uploadedKey = useRef<{ file: File; key: string } | null>(null);
  const uploadedRefs = useRef(new Map<File, string>());
  const inputRef = useRef<HTMLInputElement>(null);
  // set once the visitor picks a photo, so a saved draft never replaces it
  const pickedRef = useRef(false);
  // on phones the settings sit between photo and button: bring the result
  // into view when it is ready
  const stageRef = useRef<HTMLDivElement>(null);

  const busy = stage !== 'idle' && stage !== 'done';
  const credits = user?.credits?.remainingCredits;
  const cost = processingModes[processingMode].creditsPerImage;

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // ease the bar towards the stage target and count seconds while busy
  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
      setProgress((p) => p + (stageTarget[stage] - p) * 0.06);
    }, 200);
    return () => clearInterval(timer);
  }, [busy, stage]);

  const pickFile = async (picked: File | undefined | null) => {
    if (!picked) return false;
    pickedRef.current = true;
    setError('');
    setVersions([]);
    setResult(null);
    setStage('idle');
    const problem = await checkPicked(picked);
    if (problem) {
      setError(problem);
      return false;
    }
    setFile(picked);
    setDraftNotice('');
    uploadedKey.current = null;
    track('upload_selected', { tool });
    return true;
  };

  const receivePhoneFiles = async (files: File[]) => {
    if (busy || batchBusy || files.length !== 1) return false;
    return pickFile(files[0]);
  };

  const pickReference = async (
    kind: ReferenceKind,
    picked: File | undefined
  ) => {
    if (!picked) return;
    setError('');
    const problem = await checkPicked(picked);
    if (problem) {
      setError(problem);
      return;
    }
    setReferences((refs) => ({ ...refs, [kind]: picked }));
    track('reference_selected', { tool, kind });
  };

  const update = <K extends keyof ApparelSettings>(
    key: K,
    value: ApparelSettings[K]
  ) =>
    setSettings((s) => {
      const next = { ...s, [key]: value };
      // sellers reuse one look for a whole catalog: remember it
      try {
        localStorage.setItem(settingsKey(tool), JSON.stringify(next));
      } catch {}
      return next;
    });

  // restore the last settings after mount (not during render, so the
  // server and client markup match)
  // Links from the use-cases page carry settings in the query string
  // (?background=white&aspectRatio=1:1&padding=tight); they win over both.
  useEffect(() => {
    let saved: Partial<ApparelSettings> = {};
    try {
      saved = JSON.parse(localStorage.getItem(settingsKey(tool)) || '{}');
    } catch {}
    const query = new URLSearchParams(window.location.search);
    const fromUrl: Record<string, string> = {};
    for (const key of ['inputType', 'background', 'aspectRatio', 'padding']) {
      const value = query.get(key);
      if (value) fromUrl[key] = value;
    }
    const parsed =
      parseSettings(tool, { ...saved, ...preset, ...fromUrl }) ??
      parseSettings(tool, { ...saved, ...preset });
    if (parsed) setSettings(parsed);
    // preset is a fixed prop per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool]);

  // bring back the photo picked before signing in (see apparel-draft.ts)
  useEffect(() => {
    let cancelled = false;
    loadDraft(tool).then((draft) => {
      if (!draft || cancelled || pickedRef.current) return;
      setFile(draft.file);
      setReferences(draft.references);
      setProcessingMode('standard');
      const restoredSettings = draft.settings
        ? parseSettings(tool, draft.settings)
        : null;
      if (restoredSettings) setSettings(restoredSettings);
      setDraftNotice('restored');
      track('draft_restored', { tool });
    });
    return () => {
      cancelled = true;
    };
  }, [tool]);

  // paste an image from the clipboard anywhere on the page
  const pickFileRef = useRef(pickFile);
  pickFileRef.current = pickFile;
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (busy) return;
      const item = Array.from(e.clipboardData?.items || []).find((i) =>
        i.type.startsWith('image/')
      );
      const pasted = item?.getAsFile();
      if (pasted) {
        e.preventDefault();
        pickFileRef.current(pasted);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [busy]);

  const call = async (url: string, init: RequestInit) => {
    const resp = await fetch(url, init);
    const { code, message, data } = await resp
      .json()
      .catch(() => ({ code: -1, message: 'generic' }));
    if (!resp.ok || code !== 0)
      throw Object.assign(new Error(message || 'generic'), { data });
    return data;
  };

  const sendPhoto = async (photo: File) => {
    const form = new FormData();
    form.append('tool', tool);
    const body = await prepareUpload(photo);
    form.append(
      'file',
      body instanceof File
        ? body
        : new File([body], 'photo.jpg', { type: 'image/jpeg' })
    );
    const uploaded = await call('/api/apparel/upload', {
      method: 'POST',
      body: form,
    });
    return uploaded.key as string;
  };

  const run = useCallback(async () => {
    if (!file || busy || retrySeconds > 0) return;
    if (!user) {
      const saved = await saveDraft(tool, {
        file,
        references,
        processingMode,
        settings,
      });
      if (!saved) setDraftNotice('unavailable');
      setError('sign_in');
      setIsShowSignModal(true);
      track('sign_in_prompted', { tool });
      return;
    }
    if (typeof credits === 'number' && credits < cost) {
      void trackEvent('paywall_hit', {
        tool,
        mode: processingMode,
        balance: credits,
      });
      setError('insufficient_credits');
      return;
    }

    setError('');
    setResult(null);
    setProgress(0);
    setElapsed(0);
    track('generate_clicked', {
      tool,
      input: settings.inputType,
      references: Object.keys(references).length,
    });

    try {
      let key =
        uploadedKey.current?.file === file ? uploadedKey.current.key : '';
      if (!key) {
        setStage('uploading');
        key = await sendPhoto(file);
        uploadedKey.current = { file, key };
        void clearDraft(tool);
      }
      const refs: { kind: ReferenceKind; key: string }[] = [];
      for (const kind of referenceKinds) {
        const photo = references[kind];
        if (!photo) continue;
        let refKey = uploadedRefs.current.get(photo);
        if (!refKey) {
          setStage('uploading');
          refKey = await sendPhoto(photo);
          uploadedRefs.current.set(photo, refKey);
        }
        refs.push({ kind, key: refKey });
      }

      setStage('processing');
      const task = await call('/api/apparel/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool,
          inputKey: key,
          references: refs,
          settings,
          processingMode,
        }),
      });
      fetchUserCredits();

      const started = Date.now();
      while (Date.now() - started < POLL_LIMIT_MS) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const state = await call('/api/apparel/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: task.id }),
        });
        if (state.status === 'failed') {
          fetchUserCredits();
          throw new Error('failed');
        }
        if (state.status === 'success' && state.url) {
          setStage('finishing');
          await new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = state.url;
          });
          const completed: Result = {
            id: task.id,
            url: state.url,
            canDownload: state.canDownload,
            width: state.width,
            height: state.height,
            background: settings.background,
          };
          setResult(completed);
          setVersions((items) => [...items, completed]);
          setProgress(1);
          setStage('done');
          if (window.innerWidth < 1024) {
            const reduce = window.matchMedia(
              '(prefers-reduced-motion: reduce)'
            ).matches;
            requestAnimationFrame(() =>
              stageRef.current?.scrollIntoView({
                behavior: reduce ? 'auto' : 'smooth',
                block: 'start',
              })
            );
          }
          track('generate_succeeded', { tool });
          return;
        }
      }
      throw new Error('generic');
    } catch (e: any) {
      captureCooldown(e);
      const code = String(e?.message || 'generic');
      if (code === 'auth_required') {
        const saved = await saveDraft(tool, {
          file,
          references,
          processingMode,
          settings,
        });
        if (!saved) setDraftNotice('unavailable');
        setIsShowSignModal(true);
        setError('sign_in');
      } else {
        setError(
          code === 'insufficient_credits' ||
            code === 'standard_purchase_required' ||
            errorCodes.includes(code)
            ? code
            : 'generic'
        );
      }
      setStage('idle');
      track('generate_failed', { tool, code });
    }
  }, [
    busy,
    retrySeconds,
    captureCooldown,
    cost,
    credits,
    fetchUserCredits,
    file,
    references,
    processingMode,
    setIsShowSignModal,
    settings,
    tool,
    user,
  ]);

  const reset = () => {
    void clearDraft(tool);
    setVersions([]);
    setFile(null);
    setResult(null);
    setError('');
    setStage('idle');
    setDraftNotice('');
    setReferences({});
    uploadedKey.current = null;
    uploadedRefs.current.clear();
  };

  const note = inputNotes[settings.inputType];
  const step = result ? 3 : file ? 2 : 1;
  const stepKeys = ['photo', 'settings', 'result'] as const;
  const [ratioW, ratioH] = settings.aspectRatio.split(':').map(Number);
  const paddingPreview = { tight: 6, standard: 12, loose: 20 }[
    settings.padding
  ];

  return (
    <>
      <div className="mb-3 grid max-w-sm grid-cols-2 gap-2" data-upload-mode>
        {(['single', 'batch'] as const).map((value) => (
          <button
            key={value}
            type="button"
            disabled={busy || batchBusy}
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              'border-line bg-card text-text flex min-h-12 min-w-0 items-center justify-center gap-3 rounded-xl border px-2 py-3 text-left sm:py-2',
              mode === value && 'ring-2 ring-(--brand)'
            )}
          >
            <span className="text-sm font-semibold">
              {t(`batch.${value}_short`)}
            </span>
          </button>
        ))}
      </div>
      <details
        className="group border-line mb-3 rounded-lg border px-3 sm:hidden"
        data-mobile-quality
      >
        <summary className="text-text flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-xs [&::-webkit-details-marker]:hidden">
          <span className="font-semibold">
            {t('processing.standard')} · {t('processing.charge', { cost })}
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="text-text-sub space-y-1 pb-3 text-sm">
          <p>{t(`processing.${processingMode}_description`)}</p>
          <p>{t('processing.output_note')}</p>
        </div>
      </details>
      <p className="text-text-sub mb-3 hidden text-sm sm:block">
        {t('processing.standard')} · {t('processing.charge', { cost })}
      </p>
      {mode === 'batch' ? (
        <ApparelBatch
          tool={tool}
          processingMode={processingMode}
          settings={settings}
          onSettings={setSettings}
          onBusy={setBatchBusy}
        />
      ) : (
        <div className="studio border-line bg-card overflow-clip rounded-2xl border shadow-lg">
          {/* where the seller is: photo, settings, result */}
          <ol className="border-line flex flex-wrap items-center gap-2 border-b px-4 py-3.5 sm:gap-3 md:gap-5 md:px-6">
            {stepKeys.map((key, i) => {
              const n = i + 1;
              const state = n < step ? 'done' : n === step ? 'now' : 'next';
              return (
                <li
                  key={key}
                  aria-current={state === 'now' ? 'step' : undefined}
                  className="flex items-center gap-1 sm:gap-3 md:gap-5"
                >
                  {i > 0 && (
                    <span
                      aria-hidden
                      className="bg-line h-px w-2 sm:w-4 md:w-10"
                    />
                  )}
                  <span
                    className={cn(
                      'flex items-center gap-1 text-sm font-medium sm:gap-2',
                      state === 'next' ? 'text-text-sub' : 'text-text'
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'flex size-6 items-center justify-center rounded-full font-mono text-[0.6875rem]',
                        state === 'now' && 'bg-text text-card',
                        state === 'done' && 'bg-mint/25 text-mint-ink',
                        state === 'next' && 'ring-line-strong ring-1'
                      )}
                    >
                      {state === 'done' ? (
                        <Check strokeWidth={2.5} className="size-3.5" />
                      ) : (
                        n
                      )}
                    </span>
                    {t(`steps.${key}`)}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(250px,0.8fr)]">
            {/* Photo first on phones; settings stay beside the canvas on desktop. */}
            <div
              ref={stageRef}
              className="studio-canvas min-w-0 scroll-mt-20 p-4 md:p-6 lg:sticky lg:top-24 lg:col-start-1 lg:row-start-1 lg:self-start"
            >
              {preview ? (
                <StudioCanvas original={preview} result={result} busy={busy} />
              ) : (
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    pickFile(e.dataTransfer.files?.[0]);
                  }}
                  className={cn(
                    'group/drop bg-card relative flex aspect-[4/3] w-full md:aspect-[16/10] lg:aspect-[4/3] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl text-center transition-transform duration-300 ease-(--ease) has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-(--brand)',
                    !preview &&
                      'border-line-strong hover:border-text border border-dashed',
                    preview && 'border-line border',
                    dragging && 'border-brand scale-[1.01] border-solid',
                    busy && 'pointer-events-none'
                  )}
                  data-main-upload
                >
                  <input
                    ref={inputRef}
                    type="file"
                    aria-label={t('upload_action')}
                    accept={upload.mimeTypes.join(',')}
                    className="sr-only"
                    onChange={(e) => {
                      pickFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  {preview ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preview}
                        alt={t('photo_alt')}
                        className={cn(
                          'fade-in h-full w-full object-contain transition-opacity duration-500',
                          busy && 'opacity-60'
                        )}
                      />
                      {busy && (
                        // a soft light passing over the photo while it is made
                        <span
                          aria-hidden
                          className="pointer-events-none absolute inset-0 overflow-hidden"
                        >
                          <span className="shimmer absolute inset-y-0 left-0 w-1/3 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.7),transparent)]" />
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="flex flex-col items-center px-6">
                      <span
                        className={cn(
                          'flex size-14 items-center justify-center rounded-xl sm:size-24'
                        )}
                      >
                        <img
                          src="/ui/main.webp"
                          alt=""
                          width={160}
                          height={160}
                          className="size-14 rounded-xl object-cover sm:size-24"
                        />
                      </span>
                      <span className="btn btn-ink mt-3 min-h-11 gap-2 whitespace-nowrap px-4 text-sm sm:hidden">
                        <Upload aria-hidden className="size-4" />
                        {t('upload_action')}
                      </span>
                      <span className="text-text mt-5 hidden text-lg font-semibold tracking-tight text-balance sm:block">
                        {t('drop_title')}
                      </span>
                      <span className="eyebrow mt-2 normal-case tracking-normal">
                        {t('drop_formats')}
                      </span>
                      <span className="text-text-sub mt-1 hidden text-sm md:block">
                        {t('paste_hint')}
                      </span>
                    </span>
                  )}
                </label>
              )}
              {!preview && (
                <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                  {(
                    [
                      ['good', Check, 'bg-mint/25 text-mint-ink'],
                      ['bad', X, 'bg-warn/20 text-warn-ink'],
                    ] as const
                  ).map(([kind, Icon, color]) => (
                    <div key={kind}>
                      <p className="text-text font-medium">
                        {t(`guide_${kind}_title`)}
                      </p>
                      <ul className="text-text-sub mt-2 space-y-1.5">
                        {(t.raw(`guide_${kind}`) as string[]).map((line) => (
                          <li key={line} className="flex items-start gap-2.5">
                            <span
                              aria-hidden
                              className={cn(
                                'mt-[3px] flex size-4 shrink-0 items-center justify-center rounded-full',
                                color
                              )}
                            >
                              <Icon strokeWidth={2.5} className="size-2.5" />
                            </span>
                            {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              {result && !busy && (
                <div className="studio-result-actions mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                  <ImageDownload
                    id={result.id}
                    tool={tool}
                    canDownload={result.canDownload}
                  />
                  <Button
                    variant="outline"
                    onClick={() => {
                      track('try_again_clicked', { tool });
                      run();
                    }}
                  >
                    <RotateCcw />
                    {t('try_again')} · {t('cost_short', { cost })}
                  </Button>
                  <Button variant="outline" asChild>
                    <Link
                      href={`/clothes-color-changer?from=${result.id}`}
                      onClick={() => track('change_color_clicked', { tool })}
                    >
                      <Palette />
                      {t('change_color')}
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link
                      href={`/ai-fashion-model?from=${result.id}`}
                      onClick={() => track('put_on_model_clicked', { tool })}
                    >
                      <UserRound />
                      {t('put_on_model')}
                    </Link>
                  </Button>
                  <TrialDownloadNotice canDownload={result.canDownload} />
                  <p className="w-full text-xs text-text-sub">
                    {t('current_result', {
                      width: result.width,
                      height: result.height,
                      format: 'JPG',
                    })}
                  </p>
                </div>
              )}
              {versions.length > 0 && (
                <div
                  className="mt-4 flex gap-2 overflow-x-auto pb-2"
                  role="group"
                  aria-label={t('versions')}
                >
                  {versions.map((version, index) => (
                    <Button
                      key={version.id}
                      variant="outline"
                      disabled={busy}
                      aria-pressed={result?.id === version.id}
                      aria-label={t('version', { number: index + 1 })}
                      onClick={() => {
                        setResult(version);
                        setError('');
                      }}
                      className="studio-version h-16 w-16 shrink-0 overflow-hidden rounded-lg p-1"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={version.url}
                        alt={t('version', { number: index + 1 })}
                        className="h-full w-full rounded object-contain"
                      />
                    </Button>
                  ))}
                </div>
              )}
              {preview && !busy && (
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setTimeout(() => inputRef.current?.click(), 0);
                  }}
                  className="press text-text hover:bg-card mt-4 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium"
                >
                  <ImageUp strokeWidth={1.5} className="size-4" />
                  {t('another_photo')}
                </button>
              )}
            </div>

            {/* Parameters: left on desktop, below the upload on phones. */}
            <div className="studio-settings border-line flex min-w-0 flex-col gap-4 border-t p-4 md:p-6 lg:col-start-2 lg:row-start-1 lg:border-t-0 lg:border-l">
              <div className="lg:order-last">
                <PhoneTransfer
                  onFiles={receivePhoneFiles}
                  maxFiles={1}
                  photoVersion={preview}
                  disabled={busy}
                />
              </div>
              {preview && (
                <div className="hidden items-center gap-3 border-b border-line pb-5 lg:flex">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt={t('photo_alt')}
                    className="h-16 w-16 shrink-0 rounded-lg bg-[#faf8f4] object-contain"
                  />
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      reset();
                      setTimeout(() => inputRef.current?.click(), 0);
                    }}
                    className="h-auto whitespace-normal py-2 text-left"
                  >
                    {t('another_photo')}
                  </Button>
                </div>
              )}
              <Segmented
                label={t('legend.input')}
                value={settings.inputType}
                options={config.inputTypes}
                labels={(o) => t(`input.${o}`)}
                onChange={(v) => update('inputType', v)}
                disabled={busy}
              />
              {note && (
                <p className="bg-warn/15 text-text -mt-3 rounded-xl px-3.5 py-2.5 text-sm">
                  {note}
                </p>
              )}
              <Segmented
                label={t('legend.view')}
                value={settings.view}
                options={config.views}
                icon={(view) =>
                  view === 'back' ? null : (
                    <img
                      src={`/ui/view-${view === 'angle' ? 'angle' : 'front'}.webp`}
                      alt=""
                      width={48}
                      height={48}
                      className="size-8 rounded-lg object-cover"
                    />
                  )
                }
                labels={(o) => t(`view.${o}`)}
                onChange={(v) => update('view', v)}
                disabled={busy}
              />
              {tool === 'ghost' && settings.view === 'back' && (
                <p className="text-text-sub -mt-3 text-sm">
                  {t('view_back_hint')}
                </p>
              )}
              <fieldset disabled={busy} className="min-w-0">
                <legend className="text-text mb-1 text-sm font-medium">
                  {t('references.title')}
                </legend>
                <p className="text-text-sub mb-3 text-sm">
                  {t('references.hint')}
                </p>
                <div className="grid gap-3">
                  {referenceKinds.map((kind) => (
                    <ReferenceSlot
                      key={kind}
                      illustration={`/ui/${kind}.webp`}
                      label={t(`references.${kind}`)}
                      hint={t(`references.${kind}_hint`)}
                      file={references[kind] || null}
                      disabled={busy}
                      removeLabel={t('references.remove', {
                        name: t(`references.${kind}`),
                      })}
                      onPick={(picked) => pickReference(kind, picked)}
                      onRemove={() =>
                        setReferences(({ [kind]: _, ...rest }) => rest)
                      }
                    />
                  ))}
                </div>
              </fieldset>
              <Segmented
                label={t('legend.background')}
                value={settings.background}
                options={config.backgrounds}
                labels={(o) => t(`background.${o}`)}
                icon={(o) => <Swatch background={o} />}
                onChange={(v) => update('background', v)}
                disabled={busy}
              />
              <Segmented<AspectRatio>
                label={t('legend.ratio')}
                value={settings.aspectRatio}
                options={aspectRatios}
                labels={(o) => o}
                icon={(o) => <RatioIcon ratio={o} />}
                onChange={(v) => update('aspectRatio', v)}
                disabled={busy}
              />
              <Segmented
                label={t('legend.padding')}
                value={settings.padding}
                options={paddings}
                labels={(o) => t(`padding.${o}`)}
                onChange={(v) => update('padding', v)}
                disabled={busy}
              />
              {tool === 'flatlay' && (
                <label className="text-text flex cursor-pointer items-center gap-3 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={settings.shadow}
                    disabled={busy}
                    onChange={(e) => update('shadow', e.target.checked)}
                    className="peer sr-only"
                  />
                  {/* switch drawn with transform only */}
                  <span
                    aria-hidden
                    className="bg-line-strong peer-checked:bg-text relative h-6 w-10 shrink-0 rounded-full peer-focus-visible:ring-2 peer-focus-visible:ring-(--brand) peer-focus-visible:ring-offset-2 peer-checked:[&>span]:translate-x-4"
                  >
                    <span className="bg-card absolute top-1 left-1 size-4 rounded-full shadow-sm transition-transform duration-200 ease-(--ease)" />
                  </span>
                  {t('shadow')}
                </label>
              )}

              <div className="studio-composition border-t border-line pt-4">
                <p className="mb-2 text-sm font-medium">{t('next_settings')}</p>
                <div className="flex items-center gap-3">
                  <div
                    className="relative h-20 shrink-0 rounded border border-line-strong bg-bg"
                    style={{ aspectRatio: `${ratioW} / ${ratioH}` }}
                  >
                    <div
                      className="absolute rounded border border-dashed border-brand"
                      style={{ inset: `${paddingPreview}%` }}
                    />
                    {preview && (
                      <img
                        src={preview}
                        alt=""
                        className="absolute h-full w-full object-contain"
                        style={{ padding: `${paddingPreview}%` }}
                      />
                    )}
                  </div>
                  <p className="text-xs text-text-sub">
                    {t('composition_hint')}
                  </p>
                </div>
              </div>
              <p className="eyebrow -mb-1 normal-case tracking-normal">
                {t('output', {
                  ...canvasSize(settings.aspectRatio),
                  format: 'JPG',
                })}
              </p>

              <p className="text-text-sub text-sm">
                <TrialText
                  text={t.raw('trial_note')}
                  fallback={t('trial_fallback')}
                />
              </p>

              {/* stays in reach on phones, where the settings push it down */}
              <div className="bg-card border-line sticky bottom-0 z-10 -mx-4 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:-mx-6 md:px-6 lg:static lg:mx-0 lg:border-0 lg:p-0">
                {result ? (
                  <div className="fade-in grid gap-2">
                    <p className="text-text text-sm font-medium sm:col-span-2">
                      {t('check_note')}
                    </p>
                    <p className="text-text-sub text-sm sm:col-span-2">
                      {limitNote} {t('try_again_note', { cost })}
                    </p>
                  </div>
                ) : busy ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="bg-bg-sub relative h-13 overflow-hidden rounded-full"
                  >
                    <div
                      className="bg-text/10 absolute inset-0 origin-left"
                      style={{
                        transform: `scaleX(${progress})`,
                        transition:
                          'transform 200ms cubic-bezier(0.22,1,0.36,1)',
                      }}
                    />
                    <span
                      aria-hidden
                      className="shimmer absolute inset-y-0 left-0 w-1/3 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.65),transparent)]"
                    />
                    <span className="text-text relative flex h-full items-center justify-between px-5 text-sm font-semibold">
                      <span>
                        {stage === 'uploading' ||
                        stage === 'processing' ||
                        stage === 'finishing'
                          ? t(`stage.${stage}`)
                          : ''}
                      </span>
                      <span className="text-text-sub font-mono text-xs tabular-nums">
                        {elapsed}s
                      </span>
                    </span>
                  </div>
                ) : error === 'insufficient_credits' ||
                  error === 'standard_purchase_required' ? (
                  <StarterPurchase
                    entry={
                      error === 'standard_purchase_required'
                        ? 'restricted_standard'
                        : 'insufficient_credits'
                    }
                    mode={processingMode}
                    beforeNavigate={() =>
                      file
                        ? saveDraft(tool, {
                            file,
                            references,
                            processingMode,
                            settings,
                          }).then(() => {})
                        : Promise.resolve()
                    }
                  />
                ) : (
                  <button
                    type="button"
                    onClick={run}
                    disabled={!file || retrySeconds > 0}
                    className="btn btn-ink h-13 w-full"
                  >
                    {generateLabel}
                  </button>
                )}

                {result && !busy && (
                  <div className="mt-3">
                    <StarterPurchase
                      entry="generation_success"
                      mode={processingMode}
                    />
                  </div>
                )}

                {busy && elapsed >= 8 && (
                  <p className="text-text-sub fade-in mt-3 text-sm">
                    {elapsed >= 20 ? t('can_leave') : t('still_working')}
                  </p>
                )}

                {!busy && !result && (
                  <p className="text-text-sub mt-3 text-sm">
                    {t('cost_line', { cost })}
                    {typeof credits === 'number'
                      ? ` ${t('balance', { credits })}`
                      : ''}{' '}
                    {t('refund_line')}
                  </p>
                )}
                {draftNotice && !busy && !result && (
                  <p
                    role="status"
                    className="text-text-sub mt-3 text-sm"
                    data-draft-notice={draftNotice}
                  >
                    {t(
                      draftNotice === 'restored'
                        ? 'draft_restored_notice'
                        : 'draft_unavailable_notice'
                    )}
                  </p>
                )}

                {retrySeconds > 0 && error !== 'rate_limited' && (
                  <p className="text-text mt-3 text-sm">
                    <ApparelRateNotice
                      cooldown={cooldown}
                      seconds={retrySeconds}
                    />
                  </p>
                )}
                {error && (
                  <p
                    role="alert"
                    className="bg-warn/15 text-text fade-in mt-3 flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm"
                  >
                    <AlertCircle
                      aria-hidden
                      strokeWidth={1.75}
                      className="text-warn-ink mt-0.5 size-4 shrink-0"
                    />
                    <span>
                      {error === 'insufficient_credits' ? (
                        t.rich(
                          user && !user.emailVerified
                            ? 'insufficient_unverified'
                            : 'insufficient',
                          {
                            trial: trialCredits ?? '…',
                            link: (chunks) => (
                              <Link
                                href="/pricing"
                                className="text-primary font-semibold underline underline-offset-4"
                              >
                                {chunks}
                              </Link>
                            ),
                          }
                        )
                      ) : error === 'standard_purchase_required' ? (
                        t('processing.available_after_purchase')
                      ) : error === 'sign_in' ? (
                        signInCopy
                      ) : error === 'rate_limited' ? (
                        <ApparelRateNotice
                          cooldown={cooldown}
                          seconds={retrySeconds}
                        />
                      ) : (
                        t(
                          `errors.${errorCodes.includes(error) ? error : 'generic'}`
                        )
                      )}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
