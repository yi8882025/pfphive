import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { getWaffoCheckoutReadiness } from '@/shared/lib/waffo-config';
import { resolveApparelCopyFacts } from '@/config/apparel-copy-facts';

const expected = [
  ['credits-20', 299, 20],
  ['credits-60', 699, 80],
  ['credits-150', 1499, 300],
  ['credits-900', 3999, 900],
  ['credits-2400', 9999, 2400],
] as const;

test('every checkout locale has the same five prices, grants and one-time terms', () => {
  for (const locale of ['en', 'zh', 'es', 'pt', 'ja', 'vi']) {
    const catalog = JSON.parse(
      readFileSync(
        `src/config/locale/messages/${locale}/pages/pricing.json`,
        'utf8'
      )
    );
    const packs = catalog.page.sections.pricing.items.filter(
      (p: any) => p.interval === 'one-time' && p.credits > 0
    );
    assert.equal(packs.length, 5);
    for (const [id, amount, credits] of expected) {
      const p = packs.find((p: any) => p.product_id === id);
      assert.equal(p.amount, amount);
      assert.equal(p.credits, credits);
      assert.equal(p.currency, 'USD');
      assert.equal(p.valid_days, 365);
      assert.equal(resolveApparelCopyFacts(p.price), `$${(amount / 100).toFixed(2)}`);
      assert.ok(!p.payment_product_id, 'do not reuse an old provider price');
    }
  }
});

test('Waffo readiness includes both large packs before offering the channel', () => {
  const products = Object.fromEntries(
    expected.map(([id], i) => [id, `PROD_pack${i}`])
  );
  const settings = {
    waffo_enabled: 'true',
    waffo_environment: 'prod',
    waffo_merchant_id: 'MER_fixture',
    waffo_store_id: 'STO_fixture',
    waffo_private_key: 'synthetic',
    waffo_product_ids: JSON.stringify({ prod: products }),
  };
  assert.equal(
    getWaffoCheckoutReadiness(settings, 'production').checkout,
    true
  );
  delete products['credits-2400'];
  assert.equal(
    getWaffoCheckoutReadiness(
      { ...settings, waffo_product_ids: JSON.stringify({ prod: products }) },
      'production'
    ).checkout,
    false
  );
});
