import { readFileSync, writeFileSync } from 'node:fs';
import { PRICES_LAST_UPDATED, creditPacks } from '../src/config/seo-offers';
import { processingModes } from '../src/config/apparel';
import { SINGLE_IMAGE_AMOUNT } from '../src/shared/lib/single-image';

const starter = creditPacks[0];
const cost = processingModes.standard.creditsPerImage;
const sentence = `Prices last updated: ${PRICES_LAST_UPDATED} (${starter.currency}, before tax). Starter costs $${(starter.amount / 100).toFixed(2)} for ${Math.floor(starter.credits / cost)} Standard generations; a $${(SINGLE_IMAGE_AMOUNT / 100).toFixed(2)} single-image unlock removes the watermark from one existing result and includes no new generations. Each Standard generation uses ${cost} credits.`;
const path = 'public/llms.txt';
const before = readFileSync(path, 'utf8');
const after = before
  .replace(/Prices last updated: .*? credits\./, sentence)
  .replace(
    /Content reviewed: \d{4}-\d{2}-\d{2}/,
    `Content reviewed: ${PRICES_LAST_UPDATED}`
  );
if (process.argv.includes('--check')) {
  if (before !== after)
    throw new Error(
      'llms.txt pricing/date is stale; run scripts/sync-llms-pricing.ts'
    );
} else {
  writeFileSync(path, after);
}
