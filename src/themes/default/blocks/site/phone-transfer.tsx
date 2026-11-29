'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Images, LoaderCircle, Smartphone } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import styles from './phone-transfer.module.css';

type Session = {
  id: string;
  readToken: string;
  expiresAt: number;
  expiresIn: number;
  qr: string;
};
const endpoint = (s: Session) => `/api/phone-transfer/${s.id}`;
const headers = (s: Session) => ({ Authorization: `Bearer ${s.readToken}` });
function closeSession(s: Session) {
  return fetch(endpoint(s), {
    method: 'DELETE',
    headers: headers(s),
    keepalive: true,
  }).catch(() => {});
}

export function PhoneTransfer({
  onFiles,
  batch = false,
  maxFiles = 1,
  photoVersion,
  disabled,
}: {
  onFiles: (files: File[]) => Promise<boolean>;
  batch?: boolean;
  maxFiles?: number;
  photoVersion: string;
  disabled: boolean;
}) {
  const t = useTranslations('apparel.tool.phone_transfer'),
    locale = useLocale();
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<
    'idle' | 'loading' | 'waiting' | 'received' | 'expired' | 'error'
  >('idle');
  const [connectionError, setConnectionError] = useState(false);
  const current = useRef<Session | null>(null),
    receiving = useRef(false),
    onFileRef = useRef(onFiles),
    mounted = useRef(true);
  onFileRef.current = onFiles;
  const [transferCount, setTransferCount] = useState({ uploaded: 0, total: 0 });
  // What the phone is doing, so a slow upload never looks frozen.
  const [phone, setPhone] = useState({ connected: false, percent: 0 });
  const [receivingCount, setReceivingCount] = useState<number | null>(null);
  const latestInput = useRef({ photoVersion, disabled });
  latestInput.current = { photoVersion, disabled };
  useEffect(() => {
    mounted.current = true;
    // React cleanup does not run on reload or tab close, so revoke the code here;
    // otherwise a phone could still send to a page that no longer exists.
    const leave = () => {
      if (!current.current) return;
      void closeSession(current.current);
      current.current = null;
      setSession(null);
      setState('idle');
    };
    window.addEventListener('pagehide', leave);
    return () => {
      mounted.current = false;
      window.removeEventListener('pagehide', leave);
      if (current.current) void closeSession(current.current);
    };
  }, []);
  useEffect(() => {
    if (receiving.current || !current.current) return;
    void closeSession(current.current);
    current.current = null;
    setSession(null);
    setState('idle');
  }, [photoVersion, disabled]);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let delivered = false;
    const tick = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((session.expiresAt - Date.now()) / 1000)
      );
      if (!remaining) {
        current.current = null;
        setSession(null);
        setState('expired');
      }
    }, 1000);
    const poll = async () => {
      try {
        const response = await fetch(endpoint(session), {
          headers: headers(session),
          cache: 'no-store',
          signal: controller.signal,
        });
        if (response.status === 410 || response.status === 403) {
          current.current = null;
          setSession(null);
          setState('expired');
          return;
        }
        if (!response.ok) throw new Error('connection');
        const result = await response.json();
        setConnectionError(false);
        setTransferCount({
          uploaded: result.uploaded || 0,
          total: result.total || 1,
        });
        connected = !!result.connected;
        setPhone({
          connected: !!result.connected,
          percent: result.percent || 0,
        });
        if (result.state === 'ready') {
          if (!delivered) {
            const files: File[] = [];
            for (let index = 0; index < (result.total || 1); index++) {
              setReceivingCount(index + 1);
              const download = await fetch(
                `${endpoint(session)}?file=1&index=${index}`,
                {
                  headers: headers(session),
                  cache: 'no-store',
                  signal: controller.signal,
                }
              );
              if (!download.ok) throw new Error('download');
              const blob = await download.blob();
              if (controller.signal.aborted) return;
              files.push(
                new File([blob], `phone-photo-${index + 1}.jpg`, {
                  type: 'image/jpeg',
                })
              );
            }
            setReceivingCount(null);
            receiving.current = true;
            const accepted = await onFileRef.current(files);
            if (!accepted) {
              // The current editor cannot take these photos; retrying would only
              // download them again, so end this code and let the user start over.
              receiving.current = false;
              void closeSession(session);
              current.current = null;
              setSession(null);
              setState('error');
              return;
            }
            delivered = true;
          }
          const ack = await fetch(endpoint(session), {
            method: 'POST',
            headers: headers(session),
            signal: controller.signal,
          });
          if (!ack.ok) throw new Error('ack');
          current.current = null;
          setSession(null);
          setState('received');
          receiving.current = false;
          return;
        }
      } catch {
        if (!controller.signal.aborted) {
          setReceivingCount(null);
          setConnectionError(true);
          setTimeout(() => {
            receiving.current = false;
          }, 0);
        }
      }
      // Poll faster once the phone is connected so progress moves smoothly.
      if (!controller.signal.aborted)
        timer = setTimeout(poll, connected ? 800 : 1500);
    };
    let connected = false;
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [session]);
  async function start() {
    if (disabled || maxFiles < 1) return;
    setTransferCount({ uploaded: 0, total: 0 });
    setPhone({ connected: false, percent: 0 });
    setReceivingCount(null);
    const startingPhoto = photoVersion;
    if (current.current) await closeSession(current.current);
    current.current = null;
    setSession(null);
    setState('loading');
    setConnectionError(false);
    receiving.current = false;
    try {
      const response = await fetch(
        `/api/phone-transfer?locale=${locale}&max=${maxFiles}`,
        {
          method: 'POST',
        }
      );
      if (!response.ok) throw new Error('create');
      const next: Session = await response.json();
      next.expiresAt = Date.now() + next.expiresIn;
      if (
        !mounted.current ||
        latestInput.current.photoVersion !== startingPhoto ||
        latestInput.current.disabled
      ) {
        if (mounted.current) setState('idle');
        void closeSession(next);
        return;
      }
      current.current = next;
      setSession(next);
      setState('waiting');
    } catch {
      if (mounted.current) setState('error');
    }
  }
  const panelRef = useRef<HTMLElement | null>(null);
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const media = window.matchMedia('(min-width: 768px)');
    let visible = false,
      requested = false;
    // A page restored from the back/forward cache had its code revoked on pagehide.
    const restored = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      requested = false;
      show();
    };
    window.addEventListener('pageshow', restored);
    const show = () => {
      if (
        requested ||
        !visible ||
        !media.matches ||
        latestInput.current.photoVersion ||
        latestInput.current.disabled
      )
        return;
      requested = true;
      void startRef.current();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      show();
    });
    observer.observe(panel);
    media.addEventListener('change', show);
    return () => {
      observer.disconnect();
      media.removeEventListener('change', show);
      window.removeEventListener('pageshow', restored);
    };
  }, []);
  return (
    <aside
      ref={panelRef}
      className={styles.card}
      data-phone-transfer
      data-state={state}
    >
      <div className={styles.header}>
        <span className={styles.icon}>
          <Smartphone aria-hidden className="size-5" />
        </span>
        <div>
          <h3 className={styles.title}>{t('title')}</h3>
          <p className={styles.description}>
            {t(batch ? 'intro' : 'single_intro')}
          </p>
        </div>
      </div>
      <div className={`${styles.frame} ${!session ? styles.placeholder : ''}`}>
        {session ? (
          <>
            <img
              src={session.qr}
              alt={t('qr_alt')}
              width={208}
              height={208}
              data-transfer-qr
            />
            {[0, 1, 2, 3].map((i) => (
              <span key={i} aria-hidden className={styles.corner} />
            ))}
          </>
        ) : state === 'received' ? (
          <Check aria-hidden className={`${styles.success} size-12`} />
        ) : state === 'loading' ? (
          <LoaderCircle aria-hidden className={`${styles.spinner} size-8`} />
        ) : (
          <Smartphone aria-hidden className="size-10" />
        )}
      </div>
      <p
        className={styles.status}
        role={state === 'error' ? 'alert' : 'status'}
      >
        {session && <span aria-hidden className={styles.dot} />}
        {session
          ? connectionError
            ? t('reconnecting')
            : receivingCount !== null
              ? t('receiving', {
                  count: receivingCount,
                  total: transferCount.total,
                })
              : phone.percent > 0
                ? t('phone_uploading', { progress: phone.percent })
                : phone.connected
                  ? t('phone_connected')
                  : t('waiting')
          : state === 'received'
            ? t('received_count', { count: transferCount.total })
            : state === 'loading'
              ? t('loading')
              : state === 'error' || state === 'expired'
                ? t(state)
                : disabled
                  ? t('batch_full')
                  : t(batch ? 'intro' : 'single_intro')}
      </p>
      {session &&
        !connectionError &&
        (receivingCount !== null || phone.percent > 0) && (
          <progress
            aria-hidden
            className={styles.progress}
            max={100}
            value={
              receivingCount !== null
                ? (receivingCount / transferCount.total) * 100
                : phone.percent
            }
            data-transfer-progress
          />
        )}
      {session && transferCount.total > 1 && transferCount.uploaded > 0 && (
        <p className={styles.description}>
          {t('batch_progress', {
            count: transferCount.uploaded,
            total: transferCount.total,
          })}
        </p>
      )}
      {!session && state !== 'loading' && (
        <button
          type="button"
          disabled={disabled || maxFiles < 1}
          onClick={start}
          className={styles.action}
          data-show-phone-qr
        >
          {t(state === 'idle' ? 'show' : 'new_code')}
        </button>
      )}
      {batch && maxFiles > 0 && (
        <div className={styles.limit}>
          <Images aria-hidden className="size-3.5" />
          {t('limit', { count: maxFiles })}
        </div>
      )}
    </aside>
  );
}
