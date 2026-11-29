import { getTranslations, setRequestLocale } from 'next-intl/server';

import { envConfigs } from '@/config';
import { defaultLocale, localeTags, locales, ogLocales } from '@/config/locale';

/**
 * Absolute url of a path in a locale: English has no prefix, the other
 * locales are prefixed (/pt/pricing). The home page has no trailing slash
 * outside English (/pt, not /pt/).
 */
export function localizedUrl(path: string, locale: string = defaultLocale) {
  if (!path.startsWith('/')) path = `/${path}`;
  if (!locale || locale === defaultLocale) {
    return `${envConfigs.app_url}${path}`;
  }
  return `${envConfigs.app_url}/${locale}${path === '/' ? '' : path}`;
}

// PFPHive v1: English is indexed in full; Portuguese only for the home page.
// Other pt pages are noindex, follow with an English canonical (src/shared/pfp/Inner.tsx).
const fullyIndexedLocales = ['en'];
const coreIndexedPaths = ['/'];

const extraIndexedPaths: Record<string, string[]> = {};

export function isIndexed(path: string, locale: string = defaultLocale) {
  return (
    fullyIndexedLocales.includes(locale) ||
    coreIndexedPaths.includes(path) ||
    (extraIndexedPaths[locale]?.includes(path) ?? false)
  );
}

export const notIndexedRobots = { index: false, follow: true };

/**
 * hreflang alternates for a page translated into `pageLocales`, keyed by
 * BCP 47 tag, plus x-default pointing at the English version. Pass a map
 * of locale -> path when the path differs between locales.
 */
export function languageAlternates(
  path: string | Record<string, string>,
  pageLocales: string[] = locales
) {
  const pathFor = (locale: string) =>
    typeof path === 'string' ? path : path[locale];
  const languages: Record<string, string> = {};
  for (const locale of pageLocales) {
    if (!pathFor(locale) || !isIndexed(pathFor(locale), locale)) continue;
    languages[localeTags[locale] || locale] = localizedUrl(
      pathFor(locale),
      locale
    );
  }
  if (pathFor(defaultLocale) && pageLocales.includes(defaultLocale)) {
    languages['x-default'] = localizedUrl(pathFor(defaultLocale));
  }
  return languages;
}

// search results cut titles at roughly 60-65 characters, so a long title
// keeps its own words and drops the " | <app name>" suffix
export function withBrandSuffix(title: string, appName = envConfigs.app_name) {
  const branded = `${title} | ${appName}`;
  return branded.length <= 65 ? branded : title;
}

// get metadata for page component
export function getMetadata(
  options: {
    title?: string;
    description?: string;
    metadataKey?: string;
    canonicalUrl?: string; // relative path or full url
    imageUrl?: string;
    imageAlt?: string;
    appName?: string;
    noIndex?: boolean;
    // locales this page is translated into, for hreflang; defaults to
    // every locale, [] for none
    alternateLocales?: string[];
    // append " | <app name>" to the title
    withBrand?: boolean;
  } = {}
) {
  return async function generateMetadata({
    params,
  }: {
    params: Promise<{ locale: string }>;
  }) {
    const { locale } = await params;
    setRequestLocale(locale);

    // passed metadata
    const passedMetadata = {
      title: options.title,
      description: options.description,
    };

    // default metadata
    const defaultMetadata = await getTranslatedMetadata(
      defaultMetadataKey,
      locale
    );

    // translated metadata
    let translatedMetadata: any = {};
    if (options.metadataKey) {
      translatedMetadata = await getTranslatedMetadata(
        options.metadataKey,
        locale
      );
    }

    // canonical url
    const canonicalUrl = await getCanonicalUrl(
      options.canonicalUrl || '',
      locale || ''
    );

    let title =
      passedMetadata.title || translatedMetadata.title || defaultMetadata.title;
    const description =
      passedMetadata.description ||
      translatedMetadata.description ||
      defaultMetadata.description;

    // image url
    let imageUrl = options.imageUrl || envConfigs.app_preview_image;
    if (imageUrl.startsWith('http')) {
      imageUrl = imageUrl;
    } else {
      imageUrl = `${envConfigs.app_url}${imageUrl}`;
    }

    // app name
    let appName = options.appName;
    if (!appName) {
      appName = envConfigs.app_name || '';
    }
    if (options.withBrand && appName) {
      title = withBrandSuffix(title, appName);
    }

    const image = { url: imageUrl, alt: options.imageAlt || title };
    const path = options.canonicalUrl || '/';
    const limited = !path.startsWith('http') && !isIndexed(path, locale);

    return {
      metadataBase: new URL(envConfigs.app_url),
      title,
      description:
        passedMetadata.description ||
        translatedMetadata.description ||
        defaultMetadata.description,
      alternates: {
        canonical: canonicalUrl,
        ...(options.noIndex ||
        limited ||
        path.startsWith('http') ||
        options.alternateLocales?.length === 0
          ? {}
          : {
              languages: languageAlternates(
                options.canonicalUrl || '/',
                options.alternateLocales
              ),
            }),
      },

      openGraph: {
        type: 'website',
        locale: ogLocales[locale] || locale,
        url: canonicalUrl,
        title,
        description,
        siteName: appName,
        images: [image],
      },

      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [image],
      },

      // index, follow is the default; leaving it out lets the 404 page's
      // noindex stand alone
      ...(options.noIndex
        ? { robots: { index: false, follow: false } }
        : limited
          ? { robots: notIndexedRobots }
          : {}),
    };
  };
}

const defaultMetadataKey = 'common.metadata';

async function getTranslatedMetadata(metadataKey: string, locale: string) {
  setRequestLocale(locale);
  const t = await getTranslations(metadataKey);

  return {
    title: t.has('title') ? t('title') : '',
    description: t.has('description') ? t('description') : '',
  };
}

async function getCanonicalUrl(canonicalUrl: string, locale: string) {
  if (!canonicalUrl) {
    canonicalUrl = '/';
  }
  if (canonicalUrl.startsWith('http')) {
    return canonicalUrl;
  }
  return localizedUrl(canonicalUrl, locale);
}
