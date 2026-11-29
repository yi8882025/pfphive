import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  apparelCopyFacts,
  resolveApparelCopyFacts,
} from '../src/config/apparel-copy-facts';
import { processingModes } from '../src/config/apparel';
import { englishAspectRatios } from '../src/config/english-apparel-copy';
import { SINGLE_IMAGE_AMOUNT } from '../src/shared/lib/single-image';

test('display costs and pack generation counts use the billing quantities', () => {
  assert.equal(
    apparelCopyFacts.standardCredits,
    processingModes.standard.creditsPerImage
  );
  assert.equal(
    apparelCopyFacts.unlockPrice,
    `$${(SINGLE_IMAGE_AMOUNT / 100).toFixed(2)}`
  );
  for (const n of [1, 2, 3, 4, 5])
    assert.equal(
      apparelCopyFacts[`pack${n}Images`],
      Number(apparelCopyFacts[`pack${n}Credits`]) /
        processingModes.standard.creditsPerImage
    );
});
test('nested raw FAQ and translated messages resolve identically without changing numeric checkout data', () => {
  const input = {
    answer: '[[standardCredits]] / [[unlockPrice]]',
    amount: 50,
    credits: 0,
  };
  assert.deepEqual(resolveApparelCopyFacts(input), {
    answer: '2 / $0.50',
    amount: 50,
    credits: 0,
  });
  assert.equal(input.answer, '[[standardCredits]] / [[unlockPrice]]');
  assert.throws(() => resolveApparelCopyFacts('[[unknownFact]]'));
});
test('all six locale catalogs resolve; active prices, credits and products match English', () => {
  const en = JSON.parse(
    readFileSync('src/config/locale/messages/en/pages/pricing.json', 'utf8')
  ).page.sections.pricing.items.filter((i: any) => i.interval === 'one-time');
  for (const locale of ['en', 'zh', 'es', 'pt', 'ja', 'vi']) {
    for (const rel of [
      'apparel.json',
      'common.json',
      'pages/index.json',
      'pages/ghost-mannequin.json',
      'pages/flat-lay.json',
      'pages/pricing.json',
    ]) {
      const resolved = resolveApparelCopyFacts(
        JSON.parse(
          readFileSync(`src/config/locale/messages/${locale}/${rel}`, 'utf8')
        )
      );
      assert(!JSON.stringify(resolved).includes('[['), `${locale}/${rel}`);
    }
    const p = resolveApparelCopyFacts(
      JSON.parse(
        readFileSync(
          `src/config/locale/messages/${locale}/pages/pricing.json`,
          'utf8'
        )
      )
    );
    const items = p.page.sections.pricing.items.filter(
      (i: any) => i.interval === 'one-time'
    );
    assert.deepEqual(
      items.map((i: any) => [i.product_id, i.amount, i.credits, i.valid_days]),
      en.map((i: any) => [i.product_id, i.amount, i.credits, i.valid_days])
    );
    for (const i of items)
      assert.equal(i.price, `$${(i.amount / 100).toFixed(2)}`);
    for (const f of readdirSync(`src/config/locale/keywords/${locale}`))
      if (f.endsWith('.json'))
        assert(
          !JSON.stringify(
            resolveApparelCopyFacts(
              JSON.parse(
                // loadKeywordContent fills English ratio lists first
                readFileSync(
                  `src/config/locale/keywords/${locale}/${f}`,
                  'utf8'
                ).replaceAll(
                  '[[outputRatios]]',
                  locale === 'en' ? englishAspectRatios : '[[outputRatios]]'
                )
              )
            )
          ).includes('[[')
        );
  }
});
