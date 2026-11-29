import { NextRequest, NextResponse } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';
import createIntlMiddleware from 'next-intl/middleware';

import { routing } from '@/core/i18n/config';

const intlMiddleware = createIntlMiddleware(routing);

// One address per page. www and the bare domain are the same site, and on
// the production deployment so are the *.vercel.app addresses (the site's
// old public address among them): send them to NEXT_PUBLIC_APP_URL with the
// same path. /api is outside the matcher, so payment webhooks, payment
// returns and sign-in callbacks still work on any host.
function canonicalHostRedirect(request: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    return null;
  }
  const canonicalHost = new URL(appUrl).host;
  const host = request.headers.get('host') || '';
  if (host === canonicalHost) {
    return null;
  }
  const sameSite =
    host === `www.${canonicalHost}` || `www.${host}` === canonicalHost;
  const vercelAlias =
    process.env.VERCEL_ENV === 'production' && host.endsWith('.vercel.app');
  if (!sameSite && !vercelAlias) {
    return null;
  }
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(new URL(pathname + search, appUrl), 308);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hostRedirect = canonicalHostRedirect(request);
  if (hostRedirect) {
    return hostRedirect;
  }

  request.headers.set('x-pathname', pathname);
  // Handle internationalization first
  request.headers.set(
    'x-gmt-phone-transfer',
    /(?:^|\/)phone-upload\/?$/.test(pathname) ? '1' : '0'
  );
  const intlResponse = intlMiddleware(request);

  // Extract locale from pathname
  const locale = pathname.split('/')[1];
  const isValidLocale = routing.locales.includes(locale as any);
  const pathWithoutLocale = isValidLocale
    ? pathname.slice(locale.length + 1)
    : pathname;

  // Only check authentication for admin routes
  if (
    pathWithoutLocale.startsWith('/admin') ||
    pathWithoutLocale.startsWith('/settings') ||
    pathWithoutLocale.startsWith('/my-images') ||
    pathWithoutLocale.startsWith('/payment/result')
  ) {
    // Check if session cookie exists
    const sessionCookie = getSessionCookie(request);

    // If no session token found, redirect to sign-in
    if (!sessionCookie) {
      const signInUrl = new URL(
        isValidLocale ? `/${locale}/sign-in` : '/sign-in',
        request.url
      );
      // Add the current path (including search params) as callback - use relative path for multi-language support
      const callbackPath = pathWithoutLocale + request.nextUrl.search;
      signInUrl.searchParams.set('callbackUrl', callbackPath);
      return NextResponse.redirect(signInUrl);
    }

    // For admin routes, we need to check RBAC permissions
    // Note: Full permission check happens in the page/API route level
    // This is a lightweight session check to prevent unauthorized access
    // The detailed permission check (admin.access and specific permissions)
    // will be done in the layout or individual pages using requirePermission()
  }

  const containsEmailLink = ['/dev-inbox', '/verify-email'].includes(pathWithoutLocale.replace(/\/$/, ''));

  // Remove Set-Cookie from public pages to allow caching
  // We exclude admin, settings, activity, and auth pages from this behavior
  if (
    !containsEmailLink &&
    !pathWithoutLocale.startsWith('/admin') &&
    !pathWithoutLocale.startsWith('/settings') &&
    !pathWithoutLocale.startsWith('/my-images') &&
    !pathWithoutLocale.startsWith('/payment/result') &&
    !pathWithoutLocale.startsWith('/sign-') &&
    !pathWithoutLocale.startsWith('/auth') &&
    !pathWithoutLocale.startsWith('/forgot-password') &&
    !pathWithoutLocale.startsWith('/reset-password') &&
    !pathWithoutLocale.startsWith('/phone-upload')
  ) {
    intlResponse.headers.delete('Set-Cookie');

    // Cache-Control header for public pages
    const cacheControl = 'public, s-maxage=3600, stale-while-revalidate=14400';

    intlResponse.headers.set('Cache-Control', cacheControl);
    intlResponse.headers.set('CDN-Cache-Control', cacheControl);
    intlResponse.headers.set('Cloudflare-CDN-Cache-Control', cacheControl);
  }

  if (
    containsEmailLink ||
    pathWithoutLocale.startsWith('/forgot-password') ||
    pathWithoutLocale.startsWith('/reset-password') ||
    pathWithoutLocale.startsWith('/payment/result') ||
    pathWithoutLocale.startsWith('/phone-upload')
  ) {
    intlResponse.headers.set('Cache-Control', 'private, no-store');
    intlResponse.headers.set('CDN-Cache-Control', 'no-store');
    intlResponse.headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
  }

  if (
    pathWithoutLocale.startsWith('/phone-upload') ||
    containsEmailLink ||
    pathWithoutLocale.startsWith('/forgot-password') ||
    pathWithoutLocale.startsWith('/reset-password')
  ) {
    intlResponse.headers.set('Referrer-Policy', 'no-referrer');
    intlResponse.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  // For all other routes (including /, /sign-in, /sign-up, /sign-out), just return the intl response
  if (pathWithoutLocale.startsWith('/my-creations') || pathWithoutLocale.startsWith('/create/')) {
    intlResponse.headers.set('Cache-Control', 'private, no-store');
    intlResponse.headers.set('CDN-Cache-Control', 'no-store');
  }
  return intlResponse;
}

export const config = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
