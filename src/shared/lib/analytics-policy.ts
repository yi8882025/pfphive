/** Exclude known internal/QA browsers, never guess customer identity from country/IP. */
export const INTERNAL_ANALYTICS_COOKIE = 'gmt_internal';
export function internalAnalyticsPath(path: string) {
  return /^\/(?:[a-z]{2}\/)?(?:admin|auth-popup|auth-callback)(?:\/|$)/.test(
    path
  );
}
export function persistentAnalyticsExclusion(url: string) {
  const u = new URL(url);
  return (
    /^\/(?:[a-z]{2}\/)?admin(?:\/|$)/.test(u.pathname) ||
    u.searchParams.get('analytics') === 'off' ||
    u.searchParams.get('utm_medium')?.toLowerCase() === 'qa' ||
    u.searchParams.get('utm_source')?.toLowerCase() === 'plausible-check'
  );
}
export function explicitAnalyticsExclusion(url: string) {
  return (
    persistentAnalyticsExclusion(url) ||
    internalAnalyticsPath(new URL(url).pathname)
  );
}
export function analyticsExcluded() {
  if (typeof window === 'undefined' || typeof document === 'undefined')
    return false;
  if (persistentAnalyticsExclusion(window.location.href)) {
    // Persist explicit internal status across OAuth and client-side navigation.
    document.cookie = `${INTERNAL_ANALYTICS_COOKIE}=1; Max-Age=2592000; Path=/; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
    return true;
  }
  if (
    internalAnalyticsPath(
      window.location.pathname || new URL(window.location.href).pathname
    )
  )
    return true;
  return document.cookie
    .split(';')
    .some((c) => c.trim() === `${INTERNAL_ANALYTICS_COOKIE}=1`);
}
export function paymentReferrer(referrer: string) {
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    return ['paypal.com', 'stripe.com', 'waffo.com'].some(
      (d) => host === d || host.endsWith('.' + d)
    );
  } catch {
    return false;
  }
}
