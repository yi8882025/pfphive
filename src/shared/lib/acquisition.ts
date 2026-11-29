import { paymentReferrer } from './analytics-policy';
export const SIGNUP_COOKIE = 'signup_event';
export const PLAUSIBLE_SIGNUP_COOKIE = 'plausible_signup_event';

// Exact aliases only: never classify google.com or bing.com as AI referrals.
export const AI_SOURCE_ALIASES = {
  'chatgpt.com': [
    'chatgpt.com',
    'chatgpt',
    'chat.openai.com',
    'www.chatgpt.com',
  ],
  'perplexity.ai': ['perplexity.ai', 'perplexity', 'www.perplexity.ai'],
  copilot: ['copilot', 'copilot.microsoft.com', 'www.copilot.microsoft.com'],
  gemini: ['gemini', 'gemini.google.com', 'bard.google.com'],
} as const;

export function normalizeAcquisitionSource(value: string): string {
  const source = value
    .trim()
    .replace(/[^\w\-.:]/g, '')
    .slice(0, 100);
  const alias = source.toLowerCase();
  for (const [canonical, aliases] of Object.entries(AI_SOURCE_ALIASES)) {
    if ((aliases as readonly string[]).includes(alias)) return canonical;
  }
  return source;
}

/** First observed source. A missing referrer means unknown/direct, not proof of direct traffic. */
export function getAcquisitionSource(url: string, referrer: string): string {
  const landing = new URL(url);
  const tagged = landing.searchParams.get('utm_source')?.trim();
  if (tagged && normalizeAcquisitionSource(tagged))
    return normalizeAcquisitionSource(tagged);
  if (!referrer) return 'direct_or_unknown';
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    if (
      host.replace(/^www\./, '') === landing.hostname.replace(/^www\./, '') ||
      paymentReferrer(referrer)
    )
      return '';
    if (/^(www\.)?google\.(com|[a-z]{2}|(?:co|com)\.[a-z]{2})$/.test(host))
      return 'google';
    if (/^(www\.)?bing\.com$/.test(host)) return 'bing';
    return normalizeAcquisitionSource(host.replace(/^www\./, ''));
  } catch {
    return 'direct_or_unknown';
  }
}

export function getSignupMethod(path: string, provider?: string): string {
  if (['/sign-up/email', '/sign-in/email', '/verify-email'].includes(path))
    return 'email';
  if (path.includes('one-tap')) return 'google';
  return provider === 'google' || provider === 'github' ? provider : 'social';
}
