'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Images, Monitor } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { upload } from '@/config/apparel';
import { prepareUpload } from './apparel-upload';
import styles from './phone-transfer.module.css';

type TransferLink = { id: string; token: string };
async function validatePhoto(file: File) {
  if (!upload.mimeTypes.includes(file.type)) throw new Error('upload_type');
  if (file.size > upload.maxBytes) throw new Error('upload_size');
  const url = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      const image = new Image();
      image.onload = () =>
        Math.min(image.naturalWidth, image.naturalHeight) < upload.minShortSide
          ? reject(new Error('upload_small'))
          : resolve();
      image.onerror = () => reject(new Error('upload_invalid'));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function PhoneUploadPage() {
  const t = useTranslations('apparel.tool.phone_transfer');
  const [link, setLink] = useState<TransferLink | null>(null),
    [state, setState] = useState('loading');
  const [files, setFiles] = useState<File[]>([]),
    [previews, setPreviews] = useState<string[]>([]),
    [error, setError] = useState('');
  const [progress, setProgress] = useState(0),
    [completed, setCompleted] = useState(0),
    // Unknown until the first status reply, so neither mode's wording flashes.
    [maxFiles, setMaxFiles] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0),
    [receivedCount, setReceivedCount] = useState(0),
    [preparedCount, setPreparedCount] = useState(0);
  // Last progress sent to the computer; reports are throttled and best effort.
  const reported = useRef({ percent: -1, at: 0 });
  function report(target: TransferLink, percent: number, force = false) {
    const now = Date.now(),
      last = reported.current;
    if (!force && (percent - last.percent < 5 || now - last.at < 600)) return;
    reported.current = { percent, at: now };
    void fetch(`/api/phone-transfer/${target.id}?progress=${percent}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${target.token}` },
    })
      // Discard the body so the connection is released for the next request.
      .then((response) => response.body?.cancel())
      .catch(() => {});
  }
  const xhr = useRef<XMLHttpRequest | null>(null),
    alive = useRef(true),
    running = useRef(false);
  const prepared = useRef<Blob[]>([]),
    sent = useRef(0);
  const flow = useRef(0);
  useEffect(() => {
    alive.current = true;
    const readLink = () => {
      const match = window.location.hash
        .slice(1)
        .match(/^([a-f0-9]{32})\.([A-Za-z0-9_-]{43})$/);
      let saved: TransferLink | null = match
        ? { id: match[1], token: match[2] }
        : null;
      try {
        if (saved)
          sessionStorage.setItem('phone-transfer', JSON.stringify(saved));
        else
          saved = JSON.parse(
            sessionStorage.getItem('phone-transfer') || 'null'
          );
      } catch {}
      history.replaceState(null, '', window.location.pathname);
      flow.current++;
      xhr.current?.abort();
      running.current = false;
      prepared.current = [];
      sent.current = 0;
      setFiles([]);
      setError('');
      setProgress(0);
      setCompleted(0);
      setExpiresAt(0);
      if (
        saved &&
        /^[a-f0-9]{32}$/.test(saved.id) &&
        /^[A-Za-z0-9_-]{43}$/.test(saved.token)
      ) {
        setState('loading');
        setLink(saved);
      } else {
        setLink(null);
        setState('unpaired');
      }
    };
    readLink();
    window.addEventListener('hashchange', readLink);
    return () => {
      alive.current = false;
      flow.current++;
      xhr.current?.abort();
      window.removeEventListener('hashchange', readLink);
    };
  }, []);
  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);
  useEffect(() => {
    if (!link) return;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    const version = flow.current;
    async function poll() {
      try {
        const response = await fetch(`/api/phone-transfer/${link!.id}`, {
          headers: { Authorization: `Bearer ${link!.token}` },
          cache: 'no-store',
          signal: controller.signal,
        });
        if (response.status === 410 || response.status === 403) {
          setState('expired');
          return;
        }
        if (!response.ok) throw new Error('status');
        const data = await response.json();
        if (controller.signal.aborted || version !== flow.current) return;
        setExpiresAt(Date.now() + data.expiresIn);
        setMaxFiles(data.maxFiles || 10);
        setReceivedCount(data.total || 1);
        // Tell the computer the code was opened, once per code.
        if (data.state === 'waiting' && !data.connected) report(link!, 0, true);
        setState((previous) =>
          data.state === 'received'
            ? 'received'
            : data.state === 'ready'
              ? 'sent'
              : previous === 'loading' || previous === 'error'
                ? 'waiting'
                : previous
        );
        if (data.state === 'received') {
          try {
            sessionStorage.removeItem('phone-transfer');
          } catch {}
          return;
        }
      } catch {
        if (!controller.signal.aborted)
          setState((s) => (s === 'loading' ? 'error' : s));
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 1500);
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [link]);
  async function send(selected = files, fresh = false) {
    if (!selected.length || !link || running.current) return;
    const target = link;
    const version = flow.current;
    running.current = true;
    setError('');
    if (fresh) {
      reported.current = { percent: -1, at: 0 };
      prepared.current = [];
      sent.current = 0;
      setCompleted(0);
      setProgress(0);
    }
    try {
      if (expiresAt <= Date.now()) {
        setState('expired');
        return;
      }
      if (selected.length > maxFiles) throw new Error('too_many');
      if (prepared.current.length !== selected.length) {
        setState('preparing');
        prepared.current = [];
        setPreparedCount(0);
        // Validate the whole selection before starting a transfer, so a bad file
        // never leaves a half-filled batch that the user cannot replace.
        for (const file of selected) {
          if (!alive.current || version !== flow.current) return;
          await validatePhoto(file);
          const body = await prepareUpload(file);
          if (body.size > 4 * 1024 * 1024) throw new Error('upload_size');
          prepared.current.push(body);
          setPreparedCount(prepared.current.length);
        }
      }
      setState('sending');
      for (let index = sent.current; index < prepared.current.length; index++) {
        if (!alive.current || version !== flow.current) return;
        const body = prepared.current[index];
        for (let attempt = 0; ; attempt++) {
          try {
            await putPhoto(index, body);
            break;
          } catch (e: any) {
            // The server is briefly full: wait and send the same photo again.
            if (e.message !== 'busy' || attempt >= 4) throw e;
            await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
            if (!alive.current || version !== flow.current) return;
          }
        }
        sent.current = index + 1;
        setCompleted(index + 1);
      }
      if (alive.current && version === flow.current) {
        setProgress(100);
        setState((s) => (s === 'received' ? s : 'sent'));
      }
    } catch (e: any) {
      if (!alive.current || version !== flow.current) return;
      if (e.message === 'expired' || e.message === 'invalid_token')
        setState('expired');
      else {
        const rejected = [
          'too_many',
          'upload_type',
          'upload_size',
          'upload_small',
          'upload_invalid',
        ].includes(e.message);
        // A rejected photo cannot be fixed by retrying: clear the unfinished
        // batch so the user can choose photos again with the same code.
        if (rejected) await resetBatch(sent.current > 0);
        setState('waiting');
        setError(rejected ? e.message : 'send_failed');
      }
    } finally {
      if (version === flow.current) running.current = false;
    }
    async function resetBatch(stored: boolean) {
      if (stored)
        await fetch(`/api/phone-transfer/${target.id}?reset=1`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${target.token}` },
        }).catch(() => {});
      prepared.current = [];
      sent.current = 0;
      setFiles([]);
      setCompleted(0);
      setProgress(0);
    }
    function putPhoto(index: number, body: Blob) {
      return new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest();
        xhr.current = request;
        request.open(
          'PUT',
          `/api/phone-transfer/${target.id}?index=${index}&total=${selected.length}`
        );
        request.setRequestHeader('Authorization', `Bearer ${target.token}`);
        request.setRequestHeader('Content-Type', body.type);
        request.timeout = 60_000;
        request.upload.onprogress = (e) => {
          if (!e.lengthComputable) return;
          const percent = Math.min(
            99,
            Math.round(((index + e.loaded / e.total) / selected.length) * 100)
          );
          setProgress(percent);
          report(target, Math.max(1, percent));
        };
        request.onload = () => {
          if (request.status >= 200 && request.status < 300) resolve();
          else if (request.status === 429 || request.status === 503)
            reject(new Error('busy'));
          else {
            let code = 'send_failed';
            try {
              code = JSON.parse(request.responseText).error;
            } catch {}
            reject(new Error(code));
          }
        };
        request.onerror = request.ontimeout = () =>
          reject(new Error('send_failed'));
        request.onabort = () => reject(new Error('aborted'));
        request.send(body);
      });
    }
  }
  const locked = [
    'preparing',
    'sending',
    'sent',
    'received',
    'expired',
    'unpaired',
    'loading',
    'error',
  ].includes(state);
  const showPicker = ['waiting', 'preparing', 'sending'].includes(state);
  return (
    <main
      className="mx-auto min-h-dvh w-full max-w-lg px-5 py-8"
      data-phone-upload
    >
      <a
        href="/"
        className="flex min-h-11 items-center gap-3 text-sm font-semibold"
      >
        <img src="/logo.svg" alt="" width={32} height={32} />
        Ghost Mannequin Tool
      </a>
      <div className={styles.phoneCard}>
        <span className={styles.icon}>
          <Monitor aria-hidden className="size-5" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">
          {t('phone_title')}
        </h1>
        <p className="text-text-sub mt-3 text-sm leading-relaxed">
          {maxFiles > 0 &&
            t(maxFiles === 1 ? 'single_phone_intro' : 'phone_intro')}
        </p>
        {[
          'loading',
          'unpaired',
          'expired',
          'error',
          'sent',
          'received',
        ].includes(state) && (
          <div className="mt-7" role="status">
            {state === 'received' && (
              <Check aria-hidden className="text-primary mb-3 size-9" />
            )}
            <p>
              {state === 'received'
                ? t('phone_received_count', { count: receivedCount })
                : t(state)}
            </p>
          </div>
        )}
        {showPicker && (
          <>
            <label className={styles.picker}>
              {previews.length ? (
                <div className={styles.photoGrid}>
                  {previews.map((src, i) => (
                    <div key={src} className={styles.thumb}>
                      <img src={src} alt={t('selected_alt')} />
                      <span className={styles.fileBadge}>
                        {i < completed ? (
                          <Check aria-hidden className="size-3" />
                        ) : (
                          i + 1
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <span className={styles.pickerIcon}>
                  <Images aria-hidden className="size-8" />
                </span>
              )}
              <span
                className={
                  state === 'sending' || state === 'preparing'
                    ? 'text-sm font-medium'
                    : styles.pickerAction
                }
              >
                {state === 'preparing'
                  ? t('preparing_count', {
                      count: Math.min(preparedCount + 1, files.length),
                      total: files.length,
                    })
                  : state === 'sending'
                    ? t('sending', { progress })
                    : t(
                        files.length
                          ? 'change_photo'
                          : maxFiles === 1
                            ? 'single_choose'
                            : 'choose'
                      )}
              </span>
              {!files.length && maxFiles > 1 && (
                <span className="text-text-sub text-xs">
                  {t('limit', { count: maxFiles })}
                </span>
              )}
              <input
                type="file"
                multiple={maxFiles > 1}
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label={t(maxFiles === 1 ? 'single_choose' : 'choose')}
                disabled={locked || sent.current > 0}
                onChange={(e) => {
                  const selected = Array.from(e.target.files || []);
                  e.target.value = '';
                  if (!selected.length) return;
                  if (selected.length > maxFiles) {
                    setError('too_many');
                    return;
                  }
                  setFiles(selected);
                  void send(selected, true);
                }}
              />
            </label>
            {files.length > 0 && (
              <p className="text-text-sub mt-3 text-sm" role="status">
                {t('batch_progress', { count: completed, total: files.length })}
              </p>
            )}
            {(state === 'sending' || state === 'preparing') && (
              <progress
                aria-label={t('send')}
                value={
                  state === 'preparing'
                    ? (preparedCount / Math.max(1, files.length)) * 100
                    : progress
                }
                max={100}
                className={styles.progress}
              />
            )}
            <p className="text-text-sub mt-4 text-xs leading-relaxed">
              {t('formats')}
            </p>
            {error && (
              <p className="mt-4 text-sm" role="alert">
                {error === 'too_many'
                  ? t('too_many', { count: maxFiles })
                  : t(error)}
              </p>
            )}
            {error && files.length > 0 && (
              <button
                type="button"
                disabled={locked}
                onClick={() => void send()}
                className={styles.action}
                data-retry-phone-photo
              >
                {t('retry')}
              </button>
            )}
          </>
        )}
      </div>
      <p className="text-text-sub mt-5 text-center text-xs">{t('keep_open')}</p>
    </main>
  );
}
