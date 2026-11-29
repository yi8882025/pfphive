// Synthetic local acceptance only: never loads .env or contacts payment/image providers.
import { mkdtemp } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
const directory = await mkdtemp('/private/tmp/ghost-task22-');
const url = `file:${directory}/ledger.sqlite`;
const client = createClient({ url });
await client.execute('PRAGMA journal_mode=WAL');
await migrate(drizzle(client), {
  migrationsFolder: 'src/config/db/migrations',
});
client.close();
const env = {
  ...process.env,
  DATABASE_PROVIDER: 'sqlite',
  DATABASE_URL: url,
  DATABASE_AUTH_TOKEN: '',
  DB_SINGLETON_ENABLED: 'true',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  AUTH_URL: 'http://localhost:3000',
  AUTH_SECRET: 'synthetic-local-acceptance-secret-only',
};
delete env.WAFFO_TEST_DATABASE_FILE;
const files = process.argv.slice(2);
const child = spawn(
  process.execPath,
  [
    '--import',
    'tsx',
    '--test',
    '--test-concurrency=1',
    ...(files.length
      ? files
      : [
          'tests/trial-purchase.test.ts',
          'tests/user-events.test.ts',
          'tests/stripe-payment.test.ts',
          'tests/waffo-payment.test.ts',
          'tests/refund.test.ts',
          'tests/auth-security-checks.test.ts',
          'tests/auth-link-guard.test.ts',
        ]),
  ],
  { env, stdio: 'inherit' }
);
child.on('exit', (code) => (process.exitCode = code || 0));
