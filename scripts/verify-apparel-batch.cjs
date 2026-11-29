// Isolated real SQLite/credit-ledger integration. Storage and provider are controlled,
// so this does not claim a live private R2 acceptance test. No production DB access.
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] })
);
const { createClient } = require('@libsql/client');
async function main() {
  if (process.env.LIVE_APIMART === '1') {
    require('dotenv').config({
      path: process.env.APPAREL_ENV_FILE,
      quiet: true,
    });
    if (!process.env.APIMART_API_KEY) throw new Error('Missing live key');
  }

  const database = path.resolve('.examples-cache/batch-test.db');
  fs.mkdirSync(path.dirname(database), { recursive: true });
  fs.mkdirSync('docs/evidence/batch-mode', { recursive: true });
  if (fs.existsSync(database)) fs.unlinkSync(database);
  const remote = process.env.APPAREL_TEST_LIBSQL_URL;
  if (
    remote &&
    (!['http:', 'libsql:'].includes(new URL(remote).protocol) ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(remote).hostname))
  )
    throw new Error('Only loopback test libSQL servers are permitted');
  if (remote && process.env.LIVE_APIMART === '1')
    throw new Error('Local libSQL test must not call paid provider');
  process.env.DATABASE_URL = remote || `file:${database}`;
  process.env.DATABASE_PROVIDER = remote ? 'turso' : 'sqlite';
  process.env.DATABASE_AUTH_TOKEN = '';
  process.env.DB_SINGLETON_ENABLED = 'false';
  const client = createClient({ url: process.env.DATABASE_URL });
  global.__testTransport = client.constructor.name;
  global.__testClientVersion = JSON.parse(
    fs.readFileSync(
      path.join(
        path.dirname(require.resolve('@libsql/client')),
        '../package.json'
      ),
      'utf8'
    )
  ).version;
  if (remote) {
    const tables = await client.execute(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
    );
    await client.executeMultiple(
      'PRAGMA foreign_keys=OFF;' +
        tables.rows
          .map((row) => `DROP TABLE IF EXISTS ${JSON.stringify(row.name)};`)
          .join('') +
        'PRAGMA foreign_keys=ON;'
    );
  }
  if (!remote) await client.execute('PRAGMA journal_mode=WAL');
  const journal = JSON.parse(
    fs.readFileSync('src/config/db/migrations/meta/_journal.json', 'utf8')
  );
  for (const entry of journal.entries) {
    await client.executeMultiple(
      fs.readFileSync(`src/config/db/migrations/${entry.tag}.sql`, 'utf8')
    );
  }
  global.__testClient = client;
  global.__testUser = { id: 'batch-local-owner', email: 'owner@example.test' };
  global.__objects = new Map();
  global.__reads = 0;
  const entry = path.resolve('.examples-cache/batch-test-entry.cjs');
  fs.writeFileSync(
    entry,
    fs.readFileSync('scripts/verify-apparel-batch-entry.cjs')
  );
  const output = path.resolve('.examples-cache/batch-test-bundle.cjs');
  await esbuild.build({
    entryPoints: [entry],
    outfile: output,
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
              'export const getUserInfo=async()=>globalThis.__testUser; export const appendUserToResult=async(x)=>x;',
            '@/shared/models/config':
              'export const getAllConfigs=async()=>({apimart_api_key:process.env.LIVE_APIMART==="1"?process.env.APIMART_API_KEY:"controlled-key",r2_private_bucket:"controlled-private"});',
            '@/shared/services/storage': `export const getStorageServiceWithConfigs=()=>({uploadFile:async({key,body})=>{globalThis.__objects.set(key,body);return {success:true};},getSignedUrl:async({key})=>'data:image/jpeg;base64,'+globalThis.__objects.get(key).toString('base64'),getObject:async({key})=>{globalThis.__reads++;return globalThis.__objects.has(key)?new Response(globalThis.__objects.get(key)):new Response('',{status:404});}});`,
          };
          build.onResolve({ filter: /^@\// }, (args) =>
            mocks[args.path]
              ? { path: args.path, namespace: 'mock' }
              : undefined
          );
          build.onLoad({ filter: /.*/, namespace: 'mock' }, (args) => ({
            contents: mocks[args.path],
            loader: 'js',
          }));
        },
      },
    ],
  });
  await require(output).main();
  client.close();
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
