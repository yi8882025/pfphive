export function localMailEnabled() {
  return process.env.NODE_ENV === 'development' &&
    process.env.ANIME_LOCAL_MAIL === 'true' &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(process.env.NEXT_PUBLIC_APP_URL || '');
}
