import { envConfigs } from '..';

export const localeNames: any = {
  en: 'English',
  pt: 'Português (Brasil)',
  zh: '简体中文',
  'zh-TW': '繁體中文',
  ja: '日本語',
  ko: '한국어',
};

// PFPHive (2026-11-25): English site + Portuguese (Brazil) home page, and
// Chinese (Simplified / Traditional), Japanese and Korean with their own
// gallery pages written for local search habits (src/shared/pfp/locales).
export const locales = ['en', 'pt', 'zh', 'zh-TW', 'ja', 'ko'];

// BCP 47 tags for hreflang and <html lang>: Portuguese is written for
// Brazil and Chinese in simplified script
export const localeTags: Record<string, string> = {
  en: 'en',
  pt: 'pt-BR',
  zh: 'zh',
  'zh-TW': 'zh-TW',
  ja: 'ja',
  ko: 'ko',
};

// Open Graph locale codes
export const ogLocales: Record<string, string> = {
  en: 'en_US',
  pt: 'pt_BR',
  zh: 'zh_CN',
  'zh-TW': 'zh_TW',
  ja: 'ja_JP',
  ko: 'ko_KR',
};

// Intl date locale per site locale
export const dateLocales: Record<string, string> = {
  en: 'en-US',
  pt: 'pt-BR',
  zh: 'zh-CN',
  'zh-TW': 'zh-TW',
  ja: 'ja-JP',
  ko: 'ko-KR',
};

export const defaultLocale = envConfigs.locale;

export const localePrefix = 'as-needed';

export const localeDetection = false;

export const localeMessagesRootPath = '@/config/locale/messages';

export const localeMessagesPaths = [
  'common',
  'anime',
  'pfp',
  'landing',
  'apparel',
  'pricing',
  'settings/sidebar',
  'settings/profile',
  'settings/security',
  'settings/billing',
  'settings/payments',
  'settings/credits',
  'settings/apikeys',
  'admin/sidebar',
  'admin/balance',
  'admin/analytics',
  'admin/users',
  'admin/roles',
  'admin/permissions',
  'admin/categories',
  'admin/posts',
  'admin/payments',
  'admin/subscriptions',
  'admin/credits',
  'admin/settings',
  'admin/fields',
  'admin/apikeys',
  'admin/ai-tasks',
  'admin/generation-log',
  'admin/chats',
  'pages/index',
  'pages/pricing',
  'pages/ghost-mannequin',
  'pages/flat-lay',
  'pages/clothes-color-changer',
  'pages/ai-fashion-model',
  'pages/about',
  'pages/contact',
  'pages/my-images',
  'pages/use-cases',
  'pages/examples',
  'pages/guides',
];
