'use client';
import { events, EventKind, filterEventDetail } from '@/config/events';
import { analyticsExcluded } from './analytics-policy';
export async function trackEvent(kind: EventKind, detail: unknown = {}) {
  try {
    if (analyticsExcluded()) return false;
    if (!events[kind]?.client) return;
    const response = await fetch('/api/events', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      signal: AbortSignal.timeout(1500),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, detail: filterEventDetail(kind, detail) }),
    });
    return response.ok;
  } catch {
    /* Analytics must not interrupt navigation or generation. */
  }
}

/**
 * Send a product event to whichever analytics tools are loaded
 * (Google Analytics and/or Plausible). Safe to call when none are.
 */
export function track(
  name: string,
  props: Record<string, string | number | boolean> = {}
) {
  if (typeof window === 'undefined') return;
  if (analyticsExcluded()) return;
  const w = window as any;
  try {
    if (typeof w.gtag === 'function') {
      w.gtag('event', name, props);
    }
    if (typeof w.plausible === 'function') {
      w.plausible(name, { props });
    }
  } catch {
    // analytics must never break the tool
  }
}
