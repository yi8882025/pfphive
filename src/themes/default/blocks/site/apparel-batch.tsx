'use client';
import { PhoneTransfer } from './phone-transfer';
import { ImageDownload, TrialDownloadNotice } from './image-download';
import { StarterPurchase } from './starter-purchase';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  ApparelTool,
  ApparelSettings,
  toolConfigs,
  ProcessingMode,
  processingModes,
  upload,
  batchUpload,
  aspectRatios,
  paddings,
} from '@/config/apparel';
import { Link } from '@/core/i18n/navigation';
import { useAppContext } from '@/shared/contexts/app';
import { Button } from '@/shared/components/ui/button';
import { prepareUpload } from './apparel-upload';
import { ResultViewer } from './result-viewer';
import { useApparelCooldown } from '@/shared/hooks/use-apparel-cooldown';
import { ApparelRateNotice } from './apparel-rate-notice';

type Item = {
  canDownload?: boolean;
  file: File;
  preview: string;
  status: 'waiting' | 'processing' | 'done' | 'failed';
  id?: string;
  url?: string;
  error?: string;
  refunded?: boolean;
};
async function call(url: string, body: unknown, method = 'POST') {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok || json.code !== 0)
    throw Object.assign(new Error(json.message || 'generic'), {
      confirmedNoCharge: json.code === -1,
      data: json.data,
    });
  return json.data;
}
export function ApparelBatch({
  tool,
  processingMode,
  settings,
  onSettings,
  onBusy,
}: {
  tool: ApparelTool;
  processingMode: ProcessingMode;
  settings: ApparelSettings;
  onSettings: (settings: ApparelSettings) => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useTranslations('apparel.tool');
  const { user, fetchUserCredits, setIsShowSignModal } = useAppContext();
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [error, setError] = useState('');
  const {
    cooldown,
    seconds: retrySeconds,
    capture: captureCooldown,
  } = useApparelCooldown();
  const previews = useRef<string[]>([]);
  useEffect(
    () => () => previews.current.forEach((url) => URL.revokeObjectURL(url)),
    []
  );
  const config = toolConfigs[tool];
  const balance = user?.credits?.remainingCredits;
  const cost = processingModes[processingMode].creditsPerImage;
  const total = items.length * cost;
  const patch = (index: number, data: Partial<Item>) =>
    setItems((old) =>
      old.map((item, i) => (i === index ? { ...item, ...data } : item))
    );
  function pick(files: FileList | File[]) {
    if (running.current) return;
    if (files.length > batchUpload.maxFiles) {
      setError('too_many');
      return;
    }
    previews.current.forEach((url) => URL.revokeObjectURL(url));
    const next = Array.from(files).map((file): Item => {
      const preview = URL.createObjectURL(file);
      return { file, preview, status: 'waiting' };
    });
    previews.current = next.map((item) => item.preview);
    setItems(next);
    setError('');
  }
  async function receivePhoneFiles(files: File[]) {
    if (running.current || items.length + files.length > batchUpload.maxFiles)
      return false;
    const incoming = files.map(
      (file): Item => ({
        file,
        preview: URL.createObjectURL(file),
        status: 'waiting',
      })
    );
    previews.current.push(...incoming.map((item) => item.preview));
    setItems((old) => [...old, ...incoming]);
    setError('');
    return true;
  }
  async function run() {
    if (running.current || !items.length || retrySeconds > 0) return;
    if (!user) {
      setIsShowSignModal(true);
      return;
    }
    if (typeof balance !== 'number' || balance < total) {
      setError('insufficient');
      return;
    }
    running.current = true;
    setBusy(true);
    onBusy(true);
    setError('');
    let ids: string[] = [];
    let renewal: ReturnType<typeof setInterval> | undefined;
    try {
      ids = (await call('/api/apparel/batch-reserve', { count: items.length }))
        .ids;
      setItems((old) =>
        old.map((item) => ({
          file: item.file,
          preview: item.preview,
          status: 'waiting',
        }))
      );
      renewal = setInterval(() => {
        void call('/api/apparel/batch-reserve', { ids }, 'PATCH').catch(
          () => {}
        );
      }, 60_000);
      let cursor = 0;
      const worker = async () => {
        while (cursor < items.length) {
          const index = cursor++;
          const item = items[index];
          let taskId: string | undefined;
          let submitted = false;
          patch(index, { status: 'processing' });
          try {
            const form = new FormData();
            form.append('tool', tool);
            form.append('file', await prepareUpload(item.file), item.file.name);
            const uploaded = await fetch('/api/apparel/upload', {
              method: 'POST',
              body: form,
            }).then((res) => res.json());
            if (uploaded.code !== 0) throw new Error(uploaded.message);
            submitted = true;
            const task = await call('/api/apparel/generate', {
              tool,
              inputKey: uploaded.data.key,
              settings,
              processingMode,
              reservationId: ids[index],
            });
            taskId = task.id;
            patch(index, { id: taskId });
            void fetchUserCredits();
            const started = Date.now();
            while (Date.now() - started < 11 * 60 * 1000) {
              await new Promise((resolve) => setTimeout(resolve, 2500));
              const state = await call('/api/apparel/query', { id: taskId });
              if (state.status === 'failed') {
                patch(index, { status: 'failed', refunded: true });
                break;
              }
              if (state.status === 'success' && state.url) {
                patch(index, {
                  status: 'done',
                  url: state.url,
                  canDownload: state.canDownload,
                });
                break;
              }
            }
            // Server owns timeout refunds; request again after its 10 minute cutoff.
            if (Date.now() - started >= 11 * 60 * 1000) {
              const state = await call('/api/apparel/query', { id: taskId });
              patch(
                index,
                state.status === 'failed'
                  ? { status: 'failed', refunded: true }
                  : state.status === 'success' && state.url
                    ? {
                        status: 'done',
                        url: state.url,
                        canDownload: state.canDownload,
                      }
                    : { status: 'failed', error: 'pending' }
              );
            }
          } catch (e) {
            patch(index, {
              status: 'failed',
              error:
                taskId ||
                (submitted &&
                  !(e as { confirmedNoCharge?: boolean }).confirmedNoCharge)
                  ? 'pending'
                  : String((e as Error).message),
              refunded: false,
            });
          } finally {
            await call(
              '/api/apparel/batch-reserve',
              { ids: [ids[index]] },
              'DELETE'
            ).catch(() => {});
            void fetchUserCredits();
          }
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(3, items.length) }, worker)
      );
    } catch (e) {
      captureCooldown(e);
      setError(String((e as Error).message));
    } finally {
      if (renewal) clearInterval(renewal);
      if (ids.length)
        await call('/api/apparel/batch-reserve', { ids }, 'DELETE').catch(
          () => {}
        );
      running.current = false;
      setBusy(false);
      onBusy(false);
      void fetchUserCredits();
    }
  }
  const done = items.filter((item) => item.status === 'done' && item.id);
  const fields = [
    ['inputType', config.inputTypes, 'input'],
    ['view', config.views, 'view'],
    ['background', config.backgrounds, 'background'],
    ['aspectRatio', aspectRatios, 'ratio'],
    ['padding', paddings, 'padding'],
  ] as const;
  return (
    <div className="studio border-line bg-card space-y-5 rounded-2xl border p-4 md:p-6">
      <p className="text-text-sub text-sm">{t('batch.hint')}</p>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_280px]">
        <label
          className="border-line text-text flex cursor-pointer flex-col items-center gap-3 rounded-xl border border-dashed p-6"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files);
          }}
        >
          <img
            src="/ui/batch.webp"
            alt=""
            width={160}
            height={160}
            className="size-20 rounded-xl object-cover"
          />
          {t('batch.pick')}
          <input
            disabled={busy}
            type="file"
            multiple
            accept={upload.mimeTypes.join(',')}
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) pick(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
        <PhoneTransfer
          onFiles={receivePhoneFiles}
          batch
          disabled={busy || items.length >= 10}
          maxFiles={10 - items.length}
          photoVersion={items.map((item) => item.preview).join(',')}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map(([key, options, label]) => (
          <label key={key} className="text-text text-sm">
            {t(`legend.${label}`)}
            <select
              disabled={busy}
              value={settings[key]}
              onChange={(e) =>
                onSettings({ ...settings, [key]: e.target.value })
              }
              className="border-line bg-card mt-2 block w-full rounded-lg border p-2"
            >
              {options.map((option) => (
                <option key={option} value={option}>
                  {key === 'aspectRatio' ? option : t(`${label}.${option}`)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="text-text text-sm">
        {t('batch.price', {
          count: items.length,
          cost,
          total,
        })}{' '}
        · {t('balance', { credits: balance ?? '—' })}
      </p>
      {typeof balance === 'number' && balance < total && (
        <p className="text-text-sub text-sm">
          {t('batch.insufficient')}{' '}
          <StarterPurchase entry="insufficient_credits" mode={processingMode} />
        </p>
      )}
      {retrySeconds > 0 && error !== 'rate_limited' && (
        <p className="text-text text-sm">
          <ApparelRateNotice cooldown={cooldown} seconds={retrySeconds} />
        </p>
      )}
      {error && (
        <p role="alert" className="text-text text-sm">
          {error === 'rate_limited' ? (
            <ApparelRateNotice cooldown={cooldown} seconds={retrySeconds} />
          ) : (
            t(
              error === 'too_many'
                ? 'batch.too_many'
                : error === 'insufficient' || error === 'insufficient_credits'
                  ? 'batch.insufficient'
                  : error === 'generation_unavailable'
                    ? 'errors.generation_unavailable'
                    : 'errors.generic'
            )
          )}
        </p>
      )}
      <Button
        disabled={
          busy ||
          retrySeconds > 0 ||
          !items.length ||
          (user !== null &&
            !!user &&
            (typeof balance !== 'number' || balance < total))
        }
        onClick={run}
      >
        {t('batch.start')}
      </Button>
      {done.length > 0 && user?.credits?.canDownload === true && (
        <a
          className="btn btn-blue"
          href={`/api/apparel/download-zip?ids=${done.map((item) => item.id).join(',')}`}
        >
          {t('batch.download_all')}
        </a>
      )}
      {done.length > 0 && <TrialDownloadNotice />}
      <div
        className="grid grid-cols-2 gap-3 md:grid-cols-3"
        aria-live="polite"
        data-batch-items
      >
        {items.map((item, index) => (
          <div
            key={index}
            className="border-line min-w-0 space-y-2 rounded-xl border p-2"
          >
            <img
              src={item.url || item.preview}
              alt={t('photo_alt')}
              className="aspect-square w-full rounded-lg object-contain"
            />
            <p className="text-text truncate text-sm">{item.file.name}</p>
            <p className="text-text-sub text-sm">{t(`batch.${item.status}`)}</p>
            {item.status === 'failed' && (
              <p className="text-text-sub text-sm">
                {t(
                  item.refunded
                    ? 'batch.refunded'
                    : item.error === 'pending'
                      ? 'batch.pending'
                      : 'batch.not_charged'
                )}
              </p>
            )}
            {item.error?.startsWith('upload_') && (
              <p className="text-text-sub text-sm">
                {t(
                  `errors.${['upload_small', 'upload_type', 'upload_size', 'upload_invalid', 'upload_failed'].includes(item.error) ? item.error : 'upload_failed'}`
                )}
              </p>
            )}
            {['generation_unavailable', 'reservation_expired'].includes(
              item.error || ''
            ) && (
              <p className="text-text-sub text-sm">
                {t(`errors.${item.error}`)}
              </p>
            )}
            {item.status === 'done' && item.id && (
              <ImageDownload
                id={item.id}
                tool={tool}
                canDownload={item.canDownload}
              />
            )}
            {item.status === 'done' && item.id && item.url && (
              <ResultViewer
                original={item.preview}
                result={{ id: item.id, url: item.url }}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
