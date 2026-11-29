/** Only same-origin relative destinations; retain task query/hash and locale. */
export function safeAuthReturn(
  value: string | null | undefined,
  fallback = '/'
) {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\x00-\x1f\x7f]/.test(value)
  )
    return fallback;
  try {
    const decoded = decodeURIComponent(value);
    if (/^\/[/\\]|[\x00-\x1f\x7f]/.test(decoded)) return fallback;
    const u = new URL(value, 'https://return.invalid');
    if (
      u.origin !== 'https://return.invalid' ||
      /^\/(?:[a-z]{2}\/)?(?:sign-in|sign-up|auth-popup|auth-callback)(?:\/|$)/.test(
        u.pathname
      )
    )
      return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
