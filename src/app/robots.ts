import type { MetadataRoute } from 'next';
import { envConfigs } from '@/config';
import { locales } from '@/config/locale';

const privatePaths = [
  '/settings', '/admin', '/api', '/dev-inbox', '/sign-in', '/sign-up',
  '/forgot-password', '/reset-password', '/verify-email', '/auth-callback',
  '/auth-popup', '/no-permission', '/my-images', '/payment', '/favorites',
  '/random', '/search',
];

export default function robots(): MetadataRoute.Robots {
  if (process.env.SITE_INDEXABLE !== 'true') {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  const prefixes = ['', ...locales.map((locale) => '/' + locale)];
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: prefixes.flatMap((prefix) => privatePaths.map((path) => prefix + path)),
    },
    sitemap: envConfigs.app_url + '/sitemap.xml',
  };
}
