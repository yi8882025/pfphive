'use client';
import { ImageDownload, TrialDownloadNotice } from './image-download';

import { ReactNode, RefObject, useEffect, useRef, useState } from 'react';
import { ImageUp } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { upload } from '@/config/apparel';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { prepareUpload } from './apparel-upload';
import { ResultViewer } from './result-viewer';

/**
 * Shared parts of the follow-up tools that start from one garment image and
 * make several results (color changer, AI fashion model): picking the
 * garment, uploading, polling jobs, the progress bar and result cards.
 */

const POLL_MS = 2500;
const POLL_LIMIT_MS = 11 * 60 * 1000;

// server error codes these tools explain with apparel.tool.errors
export const knownErrors = [
  'upload_type',
  'upload_size',
  'upload_small',
  'upload_invalid',
  'upload_failed',
  'rate_limited',
  'failed',
  'generic',
];

// same checks as the main tool: type, size and a short side of 800 px
export function checkPicked(picked: File): Promise<string> {
  if (!upload.mimeTypes.includes(picked.type))
    return Promise.resolve('upload_type');
  if (picked.size > upload.maxBytes) return Promise.resolve('upload_size');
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

export async function call(url: string, init: RequestInit) {
  const resp = await fetch(url, init);
  if (!resp.ok) throw new Error('generic');
  const { code, message, data } = await resp.json();
  if (code !== 0) throw new Error(message || 'generic');
  return data;
}

/** Upload once per file; later runs reuse the stored key. */
export function useUploader(tool: 'recolor' | 'onmodel') {
  const uploaded = useRef(new Map<File, string>());
  return async (photo: File) => {
    const known = uploaded.current.get(photo);
    if (known) return known;
    const body = await prepareUpload(photo);
    const form = new FormData();
    form.append('tool', tool);
    form.append(
      'file',
      body instanceof File
        ? body
        : new File([body], 'photo.jpg', { type: 'image/jpeg' })
    );
    const data = await call('/api/apparel/upload', {
      method: 'POST',
      body: form,
    });
    uploaded.current.set(photo, data.key);
    return data.key as string;
  };
}

export type Source =
  | { kind: 'task'; taskId: string; url: string }
  | { kind: 'file'; file: File; url: string };

/**
 * The garment image: from ?from=<task id> (one of the user's finished
 * images), a click, a drop or a paste anywhere on the page.
 */
export function useSource({
  busy,
  onError,
  onPicked,
}: {
  busy: boolean;
  onError: (code: string) => void;
  onPicked?: () => void;
}) {
  const [source, setSource] = useState<Source | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // picked-photo urls stay valid while earlier results compare against
  // them; all are released when the tool unmounts
  const objectUrls = useRef<string[]>([]);
  useEffect(
    () => () => objectUrls.current.forEach((url) => URL.revokeObjectURL(url)),
    []
  );

  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get('from');
    if (!from) return;
    call('/api/apparel/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: from }),
    })
      .then((data) => {
        if (data?.status === 'success' && data.url) {
          setSource({ kind: 'task', taskId: from, url: data.url });
        }
      })
      .catch(() => {});
  }, []);

  const pick = async (picked: File | null | undefined) => {
    if (!picked || busy) return;
    onError('');
    const problem = await checkPicked(picked);
    if (problem) return onError(problem);
    const url = URL.createObjectURL(picked);
    objectUrls.current.push(url);
    setSource({ kind: 'file', file: picked, url });
    onPicked?.();
  };

  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items || []).find((i) =>
        i.type.startsWith('image/')
      );
      const pasted = item?.getAsFile();
      if (pasted) {
        e.preventDefault();
        void pickRef.current(pasted);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  // a photo dropped on the empty area or on the current photo replaces it
  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      if (!busy) setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      void pick(e.dataTransfer.files?.[0]);
    },
  };

  const restore = async (saved: any) => {
    if (saved?.kind === 'file' && saved.file instanceof File)
      await pick(saved.file);
    if (saved?.kind === 'task' && typeof saved.taskId === 'string') {
      const data = await call('/api/apparel/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: saved.taskId }),
      }).catch(() => null);
      if (data?.status === 'success' && data.url)
        setSource({ kind: 'task', taskId: saved.taskId, url: data.url });
    }
  };
  return { source, pick, restore, dropProps, dragging, fileInput };
}

export function SourcePanel({
  title,
  hint,
  fromLabel,
  busy,
  state,
  children,
}: {
  title: string;
  hint: string;
  fromLabel: string;
  busy: boolean;
  state: ReturnType<typeof useSource>;
  children?: ReactNode;
}) {
  const tt = useTranslations('apparel.tool');
  const { source, pick, dropProps, dragging, fileInput } = state;
  return (
    <section className="border-line bg-card rounded-2xl border p-4 md:p-5 lg:col-span-5">
      <h2 className="text-text text-base font-semibold">{title}</h2>
      <p className="text-text-sub mt-1 text-sm">{hint}</p>
      <input
        ref={fileInput as RefObject<HTMLInputElement>}
        type="file"
        accept={upload.mimeTypes.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {source ? (
        <div className="mt-4">
          <div
            {...dropProps}
            className={cn(
              'bg-bg-sub relative overflow-hidden rounded-xl transition-transform duration-300 ease-(--ease)',
              dragging && 'ring-brand scale-[1.01] ring-2'
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={source.url}
              alt={tt('photo_alt')}
              className="mx-auto max-h-[420px] w-full object-contain"
            />
            {source.kind === 'task' && (
              <span className="eyebrow bg-card/95 text-text absolute top-3 left-3 rounded-full px-2.5 py-1 text-[0.6875rem]">
                {fromLabel}
              </span>
            )}
          </div>
          <Button
            variant="outline"
            className="mt-3"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
            <ImageUp />
            {tt('another_photo')}
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          {...dropProps}
          className={cn(
            'group/drop bg-card border-line-strong hover:border-text mt-4 flex aspect-[4/3] w-full flex-col items-center justify-center rounded-2xl border border-dashed px-6 text-center transition-transform duration-300 ease-(--ease) focus-visible:ring-2 focus-visible:ring-(--brand)',
            dragging && 'border-brand scale-[1.01] border-solid'
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/ui/main.webp"
            alt=""
            width={160}
            height={160}
            className="size-24 rounded-xl object-cover"
          />
          <span className="text-text mt-5 text-lg font-semibold tracking-tight text-balance">
            {tt('drop_title')}
          </span>
          <span className="eyebrow mt-2 tracking-normal normal-case">
            {tt('drop_formats')}
          </span>
          <span className="text-text-sub mt-1 hidden text-sm md:block">
            {tt('paste_hint')}
          </span>
        </button>
      )}
      {children}
    </section>
  );
}

export interface BaseJob {
  canDownload?: boolean;
  key: string;
  id: string | null;
  status: 'processing' | 'success' | 'failed';
  url?: string;
  // the image it was made from, for Compare with original
  original: string;
  run: number;
}

type Phase = 'uploading' | 'starting' | 'processing';

// the progress bar eases towards these targets; while jobs are running it
// also moves with each finished one
const phaseTarget: Record<Phase, number> = {
  uploading: 0.12,
  starting: 0.22,
  processing: 0.3,
};

/** Jobs of the current page, their polling and the progress bar state. */
export function useJobs<J extends BaseJob>({
  onFailed,
  extra,
}: {
  onFailed: () => void;
  // fields to copy from the query response, e.g. calibration
  extra?: (state: any) => Partial<J>;
}) {
  const [jobs, setJobs] = useState<J[]>([]);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [runId, setRunId] = useState(0);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const runJobs = jobs.filter((j) => j.run === runId);
  const done = runJobs.filter((j) => j.status !== 'processing').length;
  const target =
    phase === 'processing' && runJobs.length
      ? phaseTarget.processing + 0.68 * (done / runJobs.length)
      : phase
        ? phaseTarget[phase]
        : 0;
  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
      // creeps a little past the target so a long wait still moves
      setProgress((p) => Math.min(0.97, p + (target + 0.08 - p) * 0.04));
    }, 200);
    return () => clearInterval(timer);
  }, [busy, target]);

  const poll = async (job: J) => {
    const started = Date.now();
    while (Date.now() - started < POLL_LIMIT_MS) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      const state = await call('/api/apparel/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: job.id }),
      }).catch(() => null);
      if (!state) continue;
      if (state.status === 'failed' || state.status === 'success') {
        setJobs((list) =>
          list.map((j) =>
            j.key === job.key
              ? {
                  ...j,
                  status: state.status,
                  url: state.url,
                  canDownload: state.canDownload,
                  ...(extra?.(state) || {}),
                }
              : j
          )
        );
        if (state.status === 'failed') onFailed();
        return;
      }
    }
    setJobs((list) =>
      list.map((j) => (j.key === job.key ? { ...j, status: 'failed' } : j))
    );
  };

  /** Start a run: returns its number; jobs added with it are polled. */
  const begin = () => {
    const run = runId + 1;
    setRunId(run);
    setBusy(true);
    setProgress(0);
    setElapsed(0);
    setPhase('uploading');
    return run;
  };
  const addAndPoll = async (started: J[]) => {
    setPhase('processing');
    setJobs((list) => [...started, ...list]);
    await Promise.all(
      started.filter((j) => j.status === 'processing').map(poll)
    );
  };
  const end = () => {
    setBusy(false);
    setPhase(null);
  };

  return {
    jobs,
    busy,
    phase,
    setPhase,
    progress,
    elapsed,
    done,
    total: runJobs.length,
    begin,
    addAndPoll,
    end,
  };
}

export function ProgressPanel({
  state,
  progressText,
}: {
  state: ReturnType<typeof useJobs<any>>;
  progressText: (done: number, total: number) => string;
}) {
  const tt = useTranslations('apparel.tool');
  const { busy, phase, progress, elapsed, done, total } = state;
  if (!busy) return null;
  return (
    <div className="mb-4">
      <div
        role="status"
        aria-live="polite"
        className="bg-bg-sub relative h-13 overflow-hidden rounded-full"
      >
        <div
          className="bg-text/10 absolute inset-0 origin-left"
          style={{
            transform: `scaleX(${progress})`,
            transition: 'transform 200ms var(--ease)',
          }}
        />
        <span
          aria-hidden
          className="shimmer absolute inset-y-0 left-0 w-1/3 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.65),transparent)]"
        />
        <span className="text-text relative flex h-full items-center justify-between gap-3 px-5 text-sm font-semibold">
          <span>
            {tt(`stage.${phase === 'uploading' ? 'uploading' : 'processing'}`)}
            {phase === 'processing' &&
              total > 0 &&
              ` · ${progressText(done, total)}`}
          </span>
          <span className="text-text-sub font-mono text-xs tabular-nums">
            {elapsed}s
          </span>
        </span>
      </div>
      {elapsed >= 8 && (
        <p className="text-text-sub fade-in mt-3 text-sm">
          {elapsed >= 20 ? tt('can_leave') : tt('still_working')}
        </p>
      )}
    </div>
  );
}

/** One result: placeholder while running, the image, actions below. */
export function JobCard({
  job,
  alt,
  failedText,
  label,
  aspect = 'aspect-[4/5]',
  children,
}: {
  job: BaseJob;
  alt: string;
  failedText: string;
  // the line under the image (colour chip, model name)
  label: ReactNode;
  aspect?: string;
  children?: ReactNode;
}) {
  const tt = useTranslations('apparel.tool');
  return (
    <li className="border-line bg-card rounded-2xl border p-2">
      <div
        className={cn(
          'bg-bg-sub flex items-center justify-center overflow-hidden rounded-xl',
          aspect
        )}
      >
        {job.status === 'success' && job.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={job.url}
            alt={alt}
            className="h-full w-full object-contain"
          />
        ) : job.status === 'failed' ? (
          <span className="text-text-sub px-3 text-center text-sm">
            {failedText}
          </span>
        ) : (
          <span className="relative flex h-full w-full items-center justify-center overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={job.original}
              alt=""
              className="absolute inset-0 h-full w-full object-contain opacity-35"
            />
            <span
              aria-hidden
              className="shimmer absolute inset-y-0 left-0 w-1/3 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.7),transparent)]"
            />
            <span className="text-text relative text-sm font-medium">
              {tt('stage.processing')}
            </span>
          </span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 px-1">
        <span className="text-text flex min-w-0 items-center gap-2 text-sm">
          {label}
        </span>
        {job.status === 'success' && job.id && (
          <ImageDownload id={job.id} canDownload={job.canDownload} compact />
        )}
      </div>
      {job.status === 'success' && (
        <TrialDownloadNotice canDownload={job.canDownload} />
      )}
      {children}
      {job.status === 'success' && job.url && job.id && (
        <ResultViewer
          className="mt-2 px-1"
          original={job.original}
          result={{ id: job.id, url: job.url }}
        />
      )}
    </li>
  );
}
