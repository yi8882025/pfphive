// Real isolated SQLite ledger; provider/private storage are controlled by default.
// MODE_LIVE=1 is a separate, two-call acceptance capped at $0.03 with no retries.
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] })
);
const { createClient } = require('@libsql/client');
async function main() {
  const live = process.env.MODE_LIVE === '1';
  const evidence =
    process.env.MODE_EVIDENCE_DIR ||
    path.join(require('node:os').tmpdir(), 'ghost-processing-modes-evidence');
  if (path.resolve(evidence).startsWith(path.resolve('docs')))
    throw Error('Evidence must stay outside repository docs');
  fs.mkdirSync(evidence, { recursive: true });
  if (
    live &&
    !JSON.parse(fs.readFileSync(path.join(evidence, 'controlled.json'))).passed
  )
    throw Error('Controlled acceptance must pass before spending');
  if (live) {
    const config = require('dotenv').parse(
      fs.readFileSync(process.env.MODE_ENV_FILE)
    );
    process.env.APIMART_API_KEY = config.APIMART_API_KEY;
    if (!process.env.APIMART_API_KEY) throw Error('Missing authorized key');
  }
  const dir = path.resolve('.examples-cache/modes');
  fs.mkdirSync(dir, { recursive: true });
  const database = path.join(dir, live ? 'live.db' : 'controlled.db');
  if (live && fs.existsSync(database))
    throw Error(
      'Live ledger exists: inspect/resume existing tasks; do not repeat POST'
    );
  if (fs.existsSync(database)) fs.unlinkSync(database);
  process.env.DATABASE_PROVIDER = 'sqlite';
  process.env.DATABASE_URL = `file:${database}`;
  process.env.DATABASE_AUTH_TOKEN = '';
  process.env.DB_SINGLETON_ENABLED = 'false';
  const client = createClient({ url: process.env.DATABASE_URL });
  const migrationsDir = 'src/config/db/migrations';
  const journal = JSON.parse(
    fs.readFileSync(path.join(migrationsDir, 'meta/_journal.json'), 'utf8')
  );
  if (journal.dialect !== 'sqlite')
    throw Error('Expected isolated SQLite migrations');
  for (const migration of journal.entries) {
    await client.executeMultiple(
      fs.readFileSync(path.join(migrationsDir, `${migration.tag}.sql`), 'utf8')
    );
  }
  global.modeClient = client;
  global.modeEvidence = evidence;
  global.modeLive = live;
  global.modeUser = { id: 'mode-local-owner', email: 'local@example.test' };
  global.modeObjects = new Map();
  await esbuild.build({
    entryPoints: ['scripts/verify-processing-modes-entry.cjs'],
    outfile: path.join(dir, 'test.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    tsconfig: 'tsconfig.json',
    plugins: [
      {
        name: 'isolated',
        setup(build) {
          const mocks = {
            '@/shared/models/user':
              'export const getUserInfo=async()=>globalThis.modeUser;export const appendUserToResult=async(x)=>x;',
            '@/shared/models/config':
              'export const getAllConfigs=async()=>({apimart_api_key:globalThis.modeLive?process.env.APIMART_API_KEY:"controlled",r2_private_bucket:"local-private-fixture"});',
            '@/shared/services/storage':
              'export const getStorageServiceWithConfigs=()=>({uploadFile:async({key,body})=>{globalThis.modeObjects.set(key,body);return{success:true};},getSignedUrl:async({key})=>"data:image/jpeg;base64,"+globalThis.modeObjects.get(key).toString("base64"),getObject:async({key})=>new Response(globalThis.modeObjects.get(key))});',
          };
          build.onResolve({ filter: /^@\// }, (args) =>
            mocks[args.path]
              ? { path: args.path, namespace: 'fixture' }
              : undefined
          );
          build.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => ({
            contents: mocks[args.path],
          }));
        },
      },
    ],
  });
  await require(path.join(dir, 'test.cjs')).main();
  client.close();
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
