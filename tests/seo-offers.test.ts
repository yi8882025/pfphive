import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import {
  aggregateOffer,
  packOffers,
  pricingProduct,
  PRICES_LAST_UPDATED,
  organizationDescription,
} from '../src/config/seo-offers';
import { processingModes } from '../src/config/apparel';

test('Offer and AggregateOffer match the unchanged billing packs in every locale', () => {
  for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
    const data = JSON.parse(
      readFileSync(
        `src/config/locale/messages/${locale}/pages/pricing.json`,
        'utf8'
      )
    );
    const packs = data.page.sections.pricing.items.filter(
      (p: any) => p.group === 'one-time'
    );
    const url = `https://www.ghostmannequintool.com/${locale === 'en' ? '' : locale + '/'}pricing`;
    const offers = packOffers(url);
    assert.equal(offers.length, 5);
    packs.forEach((pack: any, i: number) => {
      assert.equal(offers[i].price, (pack.amount / 100).toFixed(2));
      assert.equal(offers[i].priceCurrency, pack.currency);
      assert.equal(offers[i].url, url);
      assert.match(
        offers[i].name,
        new RegExp(
          `: ${Math.floor(pack.credits / processingModes.standard.creditsPerImage)} Standard images$`
        )
      );
    });
    const aggregate = aggregateOffer(url);
    assert.equal(
      Number(aggregate.lowPrice),
      Math.min(...packs.map((p: any) => p.amount)) / 100
    );
    assert.equal(
      Number(aggregate.highPrice),
      Math.max(...packs.map((p: any) => p.amount)) / 100
    );
    assert.equal(aggregate.offerCount, packs.length);
    assert.deepEqual(aggregate.offers, offers);
    assert.deepEqual(pricingProduct(url).offers, offers);
    assert(!('review' in pricingProduct(url)));
    assert(!('aggregateRating' in pricingProduct(url)));
  }
});
test('llms pricing and dates are synchronized with the central configuration', () => {
  execFileSync('node_modules/.bin/tsx', [
    'scripts/sync-llms-pricing.ts',
    '--check',
  ]);
  const text = readFileSync('public/llms.txt', 'utf8');
  assert(text.includes(`Content reviewed: ${PRICES_LAST_UPDATED}`));
  assert(text.includes(`> ${organizationDescription}`));
  assert(text.includes('Sign in with email or Google'));
});
