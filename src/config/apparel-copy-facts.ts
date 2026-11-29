import { output, processingModes } from './apparel';
import pricing from './locale/messages/en/pages/pricing.json';
import { SINGLE_IMAGE_AMOUNT } from '@/shared/lib/single-image';
import { TRIAL_CREDITS, TRIAL_STANDARD_LIMIT } from '@/shared/lib/trial-policy';

// Display-only substitutions. Billing continues to use its existing server rules.
// Keep whole translated sentences in locale files; only numeric facts vary here.
const packs = pricing.page.sections.pricing.items.filter(
  (item) => item.group === 'one-time'
);
export const apparelCopyFacts: Record<string, string | number> = {
  standardCredits: processingModes.standard.creditsPerImage,
  standardResolution: processingModes.standard.resolution,
  outputShortEdge: output.shortEdge,
  trialCredits: TRIAL_CREDITS,
  trialImages: TRIAL_STANDARD_LIMIT,
  unlockPrice: `$${(SINGLE_IMAGE_AMOUNT / 100).toFixed(2)}`,
  ...Object.fromEntries(
    packs.flatMap((item, index) => [
      [`pack${index + 1}Credits`, item.credits],
      [
        `pack${index + 1}Images`,
        Math.floor(item.credits / processingModes.standard.creditsPerImage),
      ],
      [`pack${index + 1}Price`, `$${(item.amount / 100).toFixed(2)}`],
      [`pack${index + 1}Days`, item.valid_days],
    ])
  ),
};

/** Resolve before next-intl/FAQ JSON-LD so visible and structured copy agree. */
export function resolveApparelCopyFacts<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replace(/\[\[([a-zA-Z0-9]+)\]\]/g, (token, key) => {
      if (!(key in apparelCopyFacts))
        throw new Error(`Unknown apparel copy fact: ${key}`);
      return String(apparelCopyFacts[key]);
    }) as T;
  }
  if (Array.isArray(value)) return value.map(resolveApparelCopyFacts) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        resolveApparelCopyFacts(child),
      ])
    ) as T;
  }
  return value;
}
