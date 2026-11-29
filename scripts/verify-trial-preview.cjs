// Controlled auth/storage with real routes, SQLite, entitlement and image processing.
// Never loads .env, calls a provider, charges a card or writes to a remote database.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const esbuild = require(require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] }));
const { createClient } = require('@libsql/client');
const { drizzle } = require('drizzle-orm/libsql');
const { migrate } = require('drizzle-orm/libsql/migrator');
(async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ghost-preview-test-'));
  const url = `file:${directory}/ledger.sqlite`;
  Object.assign(process.env, { DATABASE_URL: url, DATABASE_PROVIDER: 'sqlite', DATABASE_AUTH_TOKEN: '', DB_SINGLETON_ENABLED: 'true', VERCEL_ENV: 'preview' });
  const client = createClient({ url });
  await migrate(drizzle(client), { migrationsFolder: 'src/config/db/migrations' });
  client.close();
  global.__previewTest = { user: null, objects: new Map(), reads: 0, signed: 0, checkouts: [] };
  fs.mkdirSync('.examples-cache', { recursive: true });
  const outfile = path.resolve(`.examples-cache/trial-preview-${process.pid}.cjs`);
  try {
    await esbuild.build({ entryPoints: ['tests/trial-preview-entry.ts'], outfile, bundle: true, platform: 'node', format: 'cjs', packages: 'external', tsconfig: 'tsconfig.json', plugins: [{ name: 'isolated-auth-storage', setup(build) {
      const mocks = {
        'next-intl/server': `import fs from 'node:fs'; export const getLocale=async()=>"en"; export const getTranslations=async({locale='en'})=>({raw:()=>JSON.parse(fs.readFileSync('src/config/locale/messages/'+locale+'/pages/pricing.json','utf8')).page.sections.pricing});`,
        '@/shared/services/payment': `export const getPaymentService=async()=>({getProvider:(name)=>({name,createPayment:async({order})=>{globalThis.__previewTest.checkouts.push({provider:name,order});return {provider:name,checkoutParams:{},checkoutResult:{},checkoutInfo:{sessionId:'controlled-'+order.orderNo,checkoutUrl:'https://example.invalid/checkout'}};}})});`,
        '@/shared/models/user': 'export const findUserById=async()=>globalThis.__previewTest.user; export const getUserInfo=async()=>globalThis.__previewTest.user; export const appendUserToResult=async(x)=>x;',
        '@/shared/models/config': 'export const getAllConfigs=async()=>({r2_private_bucket:"controlled-private",app_url:"https://example.invalid",default_locale:"en",stripe_enabled:"true",stripe_secret_key:"sk_test_controlled",stripe_publishable_key:"pk_test_controlled",stripe_signing_secret:"whsec_controlled",paypal_enabled:"true"});',
        '@/shared/services/storage': `export const getStorageServiceWithConfigs=()=>({getSignedUrl:async({key})=>{globalThis.__previewTest.signed++;return 'https://private.invalid/'+key+'?signed=controlled';},getObject:async({key})=>{globalThis.__previewTest.reads++;const data=globalThis.__previewTest.objects.get(key);return data?new Response(data):new Response('',{status:404});}});`,
      };
      build.onResolve({filter:/^(?:@\/|next-intl\/server$)/}, args=>mocks[args.path]?{path:args.path,namespace:'mock'}:undefined);
      build.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mocks[args.path],loader:'js'}));
    }}] });
    await require(outfile).run();
  } finally { fs.rmSync(outfile, { force: true }); }
})().catch(error=>{console.error(error);process.exitCode=1;});
