// Isolated SQLite integration: never loads credentials or calls an AI provider.
const fs = require('node:fs');
const path = require('node:path');
const { createClient } = require('@libsql/client');
const { drizzle } = require('drizzle-orm/libsql');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] })
);

async function main() {
  const dir = fs.mkdtempSync(
    path.join(require('node:os').tmpdir(), 'gmt-rate-')
  );
  const client = createClient({ url: `file:${dir}/test.sqlite` });
  await client.execute('PRAGMA journal_mode=WAL');
  global.__rateConnect = () => {
    const connection = createClient({ url: `file:${dir}/test.sqlite` });
    return { database: drizzle(connection), close: () => connection.close() };
  };
  const journal = JSON.parse(
    fs.readFileSync('src/config/db/migrations/meta/_journal.json')
  );
  for (const entry of journal.entries)
    await client.executeMultiple(
      fs.readFileSync(`src/config/db/migrations/${entry.tag}.sql`, 'utf8')
    );
  global.__rateDb = drizzle(client);
  global.__rateClient = client;
  const outfile = path.resolve('.examples-cache/rate-test.cjs');
  await esbuild.build({
    entryPoints: ['tests/apparel-rate-entry.cjs'],
    outfile,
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
            '@/core/db': 'export const db=()=>globalThis.__rateDb;',
            '@/shared/models/user':
              'export const getUserInfo=async()=>globalThis.__rateUser; export const appendUserToResult=async(x)=>x;',
            '@/shared/models/config':
              'export const getAllConfigs=async()=>({});',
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
  try {
    await require(outfile).main();
  } finally {
    client.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
