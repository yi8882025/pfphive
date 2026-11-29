'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';

import { reportPendingSignup } from '@/shared/lib/signup-analytics';
import {
  analyticsExcluded,
  paymentReferrer,
} from '@/shared/lib/analytics-policy';
import { reportPendingPurchase } from '@/shared/lib/purchase-analytics';
import { usePathname } from 'next/navigation';

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  __gmtGaId?: string;
};

/** Load current settings even when the page HTML was generated before GA was enabled. */
export function GoogleAnalytics() {
  const [gaId, setGaId] = useState('');
  const [ready, setReady] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (analyticsExcluded()) {
      if (gaId) (window as any)[`ga-disable-${gaId}`] = true;
      setGaId('');
      return;
    }
    const controller = new AbortController();
    fetch('/api/config/get-configs', {
      method: 'POST',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then(({ code, data }) => {
        const id = data?.google_analytics_id;
        if (
          analyticsExcluded() ||
          code !== 0 ||
          typeof id !== 'string' ||
          !/^G-[A-Z0-9]+$/.test(id)
        )
          return;
        const w = window as AnalyticsWindow;
        w.dataLayer = w.dataLayer || [];
        w.gtag =
          w.gtag ||
          function () {
            w.dataLayer!.push(arguments);
          };
        if (w.__gmtGaId !== id) {
          w.gtag('js', new Date());
          w.gtag(
            'config',
            id,
            paymentReferrer(document.referrer) ? { ignore_referrer: true } : {}
          );
          w.__gmtGaId = id;
        }
        setGaId(id);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [pathname]);

  useEffect(() => {
    if (!ready) return;
    let purchaseInFlight = false;
    const reportSignup = () => {
      const w = window as AnalyticsWindow;
      if (w.gtag && !analyticsExcluded()) {
        reportPendingSignup(gaId, w.gtag);
        if (!purchaseInFlight) {
          purchaseInFlight = true;
          void reportPendingPurchase(gaId, w.gtag).finally(() => {
            purchaseInFlight = false;
          });
        }
      }
    };
    reportSignup();
    // Email signup happens without a reload; OAuth returns with the marker cookie.
    const timer = window.setInterval(reportSignup, 1000);
    return () => window.clearInterval(timer);
  }, [ready, gaId]);

  if (!gaId) return null;
  return (
    <Script
      id="google-analytics-live"
      src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      strategy="afterInteractive"
      onReady={() => setReady(true)}
    />
  );
}
