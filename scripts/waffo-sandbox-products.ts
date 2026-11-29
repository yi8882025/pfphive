// Explicitly test-only provisioning. The credential file must be outside Git.
import { readFileSync, writeFileSync } from 'node:fs';
import { WaffoPancake, TaxCategory, BillingPeriod } from '@waffo/pancake-ts';

async function main() {
  const file = process.env.WAFFO_SANDBOX_CREDENTIAL_FILE;
  if (!file) throw new Error('WAFFO_SANDBOX_CREDENTIAL_FILE is required');
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  if (cfg.environment !== 'test') throw new Error('Only test credentials allowed');
  const client = new WaffoPancake(cfg);
  const query = `query($store:String!){
    onetimeProducts(storeId:$store){id name status metadata prices{currency priceInfo{amount}}}
    subscriptionProducts(storeId:$store){id name status metadata billingPeriod prices{currency priceInfo{amount}}}
  }`;
  const existing = await client.graphql.query<any>({query, variables:{store:cfg.storeId}});
  if (existing.errors?.length || !existing.data) throw new Error('Cannot read test product catalog');
  const catalog = [
    ['credits-20', '20 Credits', '4.99', 20, false],
    ['credits-60', '60 Credits', '12.99', 60, false],
    ['credits-150', '150 Credits', '29.99', 150, false],
    ['starter-monthly', 'Starter Monthly', '9.99', 60, true],
    ['store-monthly', 'Store Monthly', '19.99', 160, true],
    ['catalog-monthly', 'Catalog Monthly', '39.99', 400, true],
  ] as const;
  const mapping: Record<string,string> = {};
  for (const [sku,name,amount,credits,monthly] of catalog) {
    const collection = monthly ? existing.data.subscriptionProducts : existing.data.onetimeProducts;
    const matches = collection.filter((p:any) => {
      const metadata = typeof p.metadata === 'string' ? JSON.parse(p.metadata || '{}') : p.metadata;
      return metadata?.site_product_id === sku;
    });
    if (matches.length > 1) throw new Error(`Duplicate sandbox SKU: ${sku}`);
    let product = matches[0];
    if (!product) {
      if (!process.argv.includes('--create')) throw new Error(`Missing sandbox SKU: ${sku}; use --create explicitly`);
      const params = {
        storeId:cfg.storeId, name:`Ghost Mannequin Tool — ${name}`,
        description: monthly ? `${credits} credits per monthly billing period. Basic images cost 1 credit; Standard images cost 2. Credits expire at the end of the paid billing period and do not roll over. Cancel renewal from account billing.` : `${credits} credits, valid for 365 days. Basic images cost 1 credit; Standard images cost 2. One-time purchase.`,
        prices:{USD:{amount,taxCategory:TaxCategory.SaaS}},
        metadata:{site_product_id:sku,scope:'waffo-integration-sandbox'},
      };
      const result = monthly
        ? await client.subscriptionProducts.create({...params,billingPeriod:BillingPeriod.Monthly},{idempotencyKey:`ghost-sandbox-${sku}-20261005`})
        : await client.onetimeProducts.create(params,{idempotencyKey:`ghost-sandbox-${sku}-20261005`});
      product=result.product;
      // Never publish: these products remain in the test environment.
      console.log(JSON.stringify({sku,id:product.id,created:true}));
    }
    mapping[sku]=product.id;
  }
  const verified=await client.graphql.query<any>({query,variables:{store:cfg.storeId}});
  if (verified.errors?.length || !verified.data) throw new Error('Catalog verification failed');
  for (const [sku,,amount,,monthly] of catalog) {
    const list=monthly?verified.data.subscriptionProducts:verified.data.onetimeProducts;
    const p=list.find((p:any)=>p.id===mapping[sku]);
    if (!p || p.status!=='active' || p.prices.find((x:any)=>x.currency==='USD')?.priceInfo.amount!==amount || (monthly&&p.billingPeriod!=='monthly')) throw new Error(`Catalog mismatch: ${sku}`);
  }
  const output=process.env.WAFFO_SANDBOX_MAPPING_FILE;
  if (output) writeFileSync(output,JSON.stringify({test:mapping,prod:{}},null,2),{mode:0o600});
  console.log(JSON.stringify({environment:'test',verified:6,mapping}));
}
main().catch((error)=>{console.error(error.message);process.exitCode=1;});
