'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import {
  PURCHASE_COOKIE,
  PLAUSIBLE_PURCHASE_COOKIE,
} from '@/shared/lib/purchase-analytics';
import {
  parsePaymentResult,
  type PaymentResultData,
} from '@/shared/lib/payment-status';

/** The return URL is only a lookup key. Only the authenticated API can confirm payment. */
export function PaymentResult({ orderNo }: { orderNo: string }) {
  const t = useTranslations('common.payment_result');
  const locale = useLocale();
  const [data, setData] = useState<PaymentResultData | null>(null);
  const [state, setState] = useState<'checking' | 'stopped' | 'error' | 'auth'>(
    'checking'
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let disposed = false;
    let count = 0;
    let timer: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;
    const deadline = Date.now() + 60_000;
    setData(null);
    setState('checking');
    async function check() {
      request = new AbortController();
      const timeout = setTimeout(
        () => request?.abort(),
        Math.min(8_000, Math.max(1, deadline - Date.now()))
      );
      try {
        const response = await fetch(
          `/api/payment/status?order_no=${encodeURIComponent(orderNo)}`,
          {
            cache: 'no-store',
            signal: request.signal,
          }
        );
        if (disposed) return;
        if (response.status === 401) {
          setState('auth');
          return;
        }
        if (!response.ok) throw new Error('Unable to verify order');
        const body = await response.json();
        const result = parsePaymentResult(body);
        if (disposed) return;
        setData(result);
        if (result.status === 'paid' && body.analyticsPurchase) {
          for (const name of [PURCHASE_COOKIE, PLAUSIBLE_PURCHASE_COOKIE])
            document.cookie = `${name}=${encodeURIComponent(orderNo)}; Max-Age=3600; Path=/; SameSite=Lax; Secure`;
        }
        if (result.status !== 'pending') {
          setState('stopped');
          return;
        }
        count += 1;
        if (count >= 12 || Date.now() + 3_000 >= deadline) {
          setState('stopped');
          return;
        }
        timer = setTimeout(check, 3_000);
      } catch {
        if (!disposed) setState('error');
      } finally {
        clearTimeout(timeout);
      }
    }
    void check();
    return () => {
      disposed = true;
      clearTimeout(timer);
      request?.abort();
    };
  }, [orderNo, attempt]);

  const status =
    state === 'error' || state === 'auth' ? state : data?.status || 'pending';
  return (
    <div className="shell py-16 md:py-24">
      <div className="border-line bg-card mx-auto max-w-xl space-y-6 rounded-3xl border p-6 md:p-10">
        <div role="status" aria-live="polite" className="space-y-3">
          {state === 'checking' && (
            <Loader2 aria-hidden className="size-7 animate-spin" />
          )}
          {status === 'paid' && (
            <CheckCircle2 aria-hidden className="size-7 text-green-700" />
          )}
          <h1 className="text-2xl font-semibold">{t(`${status}.title`)}</h1>
          <p className="text-muted-foreground">
            {t(
              status === 'paid' && data?.returnTo
                ? 'credited'
                : status === 'paid' && data?.imageTaskId
                  ? 'image_unlocked'
                  : `${status}.description`
            )}
          </p>
          {status === 'pending' && state === 'stopped' && (
            <p>{t('still_pending')}</p>
          )}
        </div>
        <p className="text-muted-foreground break-all text-sm">
          {t('order')}: {orderNo}
        </p>
        {data && state !== 'error' && state !== 'auth' && (
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt>{t('amount')}</dt>
              <dd>
                {new Intl.NumberFormat(locale, {
                  style: 'currency',
                  currency: data.currency,
                }).format(data.amount / 100)}
              </dd>
            </div>
            {data.status === 'paid' && !data.imageTaskId && (
              <div className="flex justify-between gap-4">
                <dt>{t('credits')}</dt>
                <dd>{data.credits}</dd>
              </div>
            )}
          </dl>
        )}
        <div className="flex flex-wrap gap-3">
          {status === 'paid' && data?.returnTo && (
            <Button asChild>
              <a href={data.returnTo}>{t('back_photo')}</a>
            </Button>
          )}
          {status === 'paid' && data?.imageTaskId && (
            <Button asChild>
              <Link
                href={`/my-images?image=${encodeURIComponent(data.imageTaskId)}`}
              >
                {t('download_image')}
              </Link>
            </Button>
          )}
          {state !== 'checking' &&
            (status === 'pending' || status === 'error') && (
              <Button onClick={() => setAttempt((value) => value + 1)}>
                {t('retry')}
              </Button>
            )}
          {state === 'auth' && (
            <Button asChild>
              <Link
                href={`/sign-in?callbackUrl=${encodeURIComponent(`/payment/result?order_no=${orderNo}`)}`}
              >
                {t('sign_in')}
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/settings/credits">{t('balance')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/settings/payments">{t('orders')}</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/contact">{t('contact')}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
