'use client';

import { trackEvent as track } from '@/shared/lib/track';
import { useEffect } from 'react';

import { getCookie, setCookie } from '@/shared/lib/cookie';
import { getAcquisitionSource } from '@/shared/lib/acquisition';
import { analyticsExcluded } from '@/shared/lib/analytics-policy';

const COOKIE_NAME = 'utm_source';
const COOKIE_DAYS = 30;

function sanitizeUtmSource(value: string) {
  const decoded = (() => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  })();

  return decoded
    .trim()
    .replace(/[^\w\-.:]/g, '') // allow a-zA-Z0-9_ - . :
    .slice(0, 100);
}

// randomUUID only exists in secure contexts and newer browsers (Safari 15.4+);
// getRandomValues works everywhere, so build the same v4 format from it.
function visitorId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(
    ''
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Capture utm_source from landing URL and persist in cookie.
 * This enables server-side signup to save it into the user table.
 */
export function UtmCapture() {
  useEffect(() => {
    if (analyticsExcluded()) return;
    // First touch only; anonymous ID never forces server rendering of public pages.
    if (!getCookie('gmt_vid') && !getCookie('gmt_visit_done')) {
      const id = visitorId();
      document.cookie = `gmt_vid=${id}; Max-Age=2592000; Path=/; SameSite=Lax; Secure`;
      void track('visit', {
        path: window.location.pathname,
        source: getAcquisitionSource(window.location.href, document.referrer),
        language: document.documentElement.lang || 'en',
      }).then((ok) => {
        if (!ok) return;
        document.cookie =
          'gmt_visit_done=1; Max-Age=2592000; Path=/; SameSite=Lax; Secure';
      });
    }
    // Don’t overwrite if already captured.
    if (getCookie(COOKIE_NAME)) return;

    const utmSource = getAcquisitionSource(
      window.location.href,
      document.referrer
    );
    if (!utmSource) return;

    const sanitized = sanitizeUtmSource(utmSource);
    if (!sanitized) return;

    // Store encoded to keep cookie safe.
    setCookie(COOKIE_NAME, encodeURIComponent(sanitized), COOKIE_DAYS);
  }, []);

  return null;
}
