// Run in the existing application environment. Defaults to a read-only catalog audit.
// --apply adds only the two approved SKUs and atomically extends their mapping.
import assert from 'node:assert/strict';
import { createClient } from '@libsql/client/http';
import { WaffoPancake, TaxCategory } from '@waffo/pancake-ts';

const catalog = [
  { sku: 'credits-900', amount: '39.99', images: 450, credits: 900 },
  { sku: 'credits-2400', amount: '99.99', images: 1200, credits: 2400 },
];
async function main() {
  const db = createClient({
    url: process.env.DATABASE_URL!,
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });
  try {
    const config = Object.fromEntries(
      (
        await db.execute(
          "select name,value from config where name like 'waffo_%'"
        )
      ).rows.map((r) => [String(r.name), String(r.value)])
    );
    assert.equal(config.waffo_environment, 'prod');
    assert.equal(config.waffo_enabled, 'true');
    assert.ok(
      !process.env.WAFFO_PRODUCT_IDS && !process.env.waffo_product_ids,
      'Environment mapping requires a separate deployment change'
    );
    const client = new WaffoPancake({
      merchantId: config.waffo_merchant_id,
      privateKey: process.env.WAFFO_PRIVATE_KEY!,
      environment: 'prod',
    });
    const original = config.waffo_product_ids;
    const mapping = JSON.parse(original);
    const read = async () => {
      const r = await client.graphql.query<any>({
        query:
          'query($store:String!){onetimeProducts(storeId:$store){id name description status store{id} metadata prices{currency priceInfo{amount}}}}',
        variables: { store: config.waffo_store_id },
      });
      assert.ok(
        !r.errors?.length && Array.isArray(r.data?.onetimeProducts),
        'Catalog read failed'
      );
      return r.data.onetimeProducts;
    };
    let products = await read();
    const old = products.find((p: any) => p.id === mapping.prod['credits-150']);
    assert.equal(old?.store?.id, config.waffo_store_id);
    assert.equal(old.status, 'active');
    assert.equal(
      Number(
        old.prices.find((p: any) => p.currency === 'USD')?.priceInfo.amount
      ),
      14.99
    );
    console.log(
      JSON.stringify({
        environment: 'prod',
        store: config.waffo_store_id,
        existingCatalogVerified: true,
        apply: process.argv.includes('--apply'),
      })
    );
    for (const item of catalog) {
      const find = () =>
        products.filter((p: any) => {
          const meta =
            typeof p.metadata === 'string'
              ? JSON.parse(p.metadata || '{}')
              : p.metadata;
          return (
            meta?.site_product_id === item.sku ||
            p.id === mapping.prod[item.sku]
          );
        });
      let matches = find();
      assert.ok(matches.length <= 1, `Duplicate ${item.sku}`);
      if (!matches.length && process.argv.includes('--apply')) {
        await client.onetimeProducts.create(
          {
            storeId: config.waffo_store_id,
            name: `Ghost Mannequin Tool - ${item.images} Standard images`,
            description: `${item.images} Standard 2K images (${item.credits} credits). Standard generation uses 2 credits per image. Credits valid for 365 days. One-time purchase, no automatic renewal.`,
            prices: {
              USD: { amount: item.amount, taxCategory: TaxCategory.SaaS },
            },
            metadata: {
              site_product_id: item.sku,
              credits: item.credits,
              valid_days: 365,
            },
          },
          { idempotencyKey: `gmt-prod-${item.sku}-20261028-v1` }
        );
        products = await read();
        matches = find();
      }
      if (!matches.length) {
        console.log(JSON.stringify({ sku: item.sku, missing: true }));
        continue;
      }
      assert.equal(matches.length, 1);
      const p = matches[0];
      assert.equal(p.store.id, config.waffo_store_id);
      assert.equal(p.status, 'active');
      assert.equal(
        Number(
          p.prices.find((p: any) => p.currency === 'USD')?.priceInfo.amount
        ),
        Number(item.amount)
      );
      assert.ok(
        p.description?.includes(`${item.credits} credits`) &&
          p.description?.includes('365 days')
      );
      mapping.prod[item.sku] = p.id;
      console.log(
        JSON.stringify({
          sku: item.sku,
          id: p.id,
          amount: item.amount,
          credits: item.credits,
          verified: true,
        })
      );
    }
    if (process.argv.includes('--apply')) {
      for (const item of catalog) assert.ok(mapping.prod[item.sku]);
      const result = await db.execute({
        sql: 'update config set value=? where name=? and value=?',
        args: [JSON.stringify(mapping), 'waffo_product_ids', original],
      });
      assert.equal(
        result.rowsAffected,
        1,
        'Concurrent config change: verify before retrying'
      );
      const saved = (
        await db.execute(
          "select value from config where name='waffo_product_ids'"
        )
      ).rows[0].value;
      assert.deepEqual(JSON.parse(String(saved)), mapping);
      console.log(
        JSON.stringify({ mappingSaved: true, existingMappingsPreserved: true })
      );
    }
  } finally {
    db.close();
  }
}
main().catch((e) => {
  console.error(
    'Catalog operation failed:',
    e instanceof assert.AssertionError
      ? e.message
      : e?.status || e?.name || 'unknown'
  );
  process.exitCode = 1;
});
