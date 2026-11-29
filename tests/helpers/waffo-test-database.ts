import { randomUUID } from 'node:crypto';
import { lstat, mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';

export interface PaymentTestDatabaseReceipt {
  purpose: 'waffo-payment-acceptance';
  databaseName: string;
  createdEmpty: true;
  url: string;
  authToken: string;
  safetyToken: string;
}

export function validatePaymentTestReceipt(
  value: unknown
): PaymentTestDatabaseReceipt {
  const receipt = value as PaymentTestDatabaseReceipt;
  if (
    !receipt ||
    receipt.purpose !== 'waffo-payment-acceptance' ||
    receipt.createdEmpty !== true ||
    !/^waffo-payment-sandbox-[a-z0-9-]{8,40}$/.test(receipt.databaseName) ||
    typeof receipt.authToken !== 'string' ||
    !receipt.authToken ||
    !/^[a-f0-9-]{36}$/.test(receipt.safetyToken)
  )
    throw new Error('Invalid dedicated payment-test database receipt');
  const target = new URL(receipt.url);
  if (
    target.protocol !== 'libsql:' ||
    !target.hostname.endsWith('.turso.io') ||
    !target.hostname.startsWith(receipt.databaseName + '-') ||
    target.username ||
    target.password ||
    target.search ||
    target.hash ||
    (target.pathname && target.pathname !== '/')
  )
    throw new Error('Refusing a database outside the explicit payment sandbox');
  return receipt;
}

export async function checkPaymentTestDatabaseOwnership(
  client: ReturnType<typeof createClient>,
  receipt?: PaymentTestDatabaseReceipt
) {
  const tables = await client.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
  );
  if (tables.rows.length) {
    if (
      !receipt ||
      !tables.rows.some((row) => row.name === '__waffo_acceptance_guard')
    )
      throw new Error(
        'Refusing nonempty database without a matching payment-test ownership marker'
      );
    const marker = await client.execute(
      'SELECT purpose, safety_token FROM __waffo_acceptance_guard WHERE id = 1'
    );
    if (
      marker.rows.length !== 1 ||
      marker.rows[0].purpose !== receipt.purpose ||
      marker.rows[0].safety_token !== receipt.safetyToken
    )
      throw new Error('Payment-test database ownership marker mismatch');
  }
  return tables.rows.length === 0;
}

/** Never reads DATABASE_URL, never drops tables, and never cleans an unknown DB. */
export async function openPaymentTestDatabase() {
  const receiptFile = process.env.WAFFO_TEST_DATABASE_FILE;
  let receipt: PaymentTestDatabaseReceipt | undefined;
  let url: string;
  if (receiptFile) {
    if (!path.isAbsolute(receiptFile))
      throw new Error('Test receipt path must be absolute');
    const info = await lstat(receiptFile);
    if (
      !info.isFile() ||
      (info.mode & 0o777) !== 0o600 ||
      info.uid !== process.getuid?.()
    )
      throw new Error(
        'Test receipt must be an owned regular file with mode 0600'
      );
    receipt = validatePaymentTestReceipt(
      JSON.parse(await readFile(receiptFile, 'utf8'))
    );
    url = receipt.url;
  } else {
    const dir = await mkdtemp(path.join(tmpdir(), 'waffo-ledger-'));
    url = `file:${dir}/ledger.sqlite`;
  }
  const authToken = receipt?.authToken || '';
  // Keep database requests independent of the PayPal test's fetch mock.
  const fetch = globalThis.fetch.bind(globalThis);
  const connect = () => createClient({ url, authToken, fetch });
  const client = connect();
  const database = drizzle(client);
  try {
    const empty = await checkPaymentTestDatabaseOwnership(client, receipt);
    if (!receipt) await client.execute('PRAGMA journal_mode=WAL');
    // Use the real migrator so previews will not attempt to apply 0000–0002 twice.
    await migrate(database, {
      migrationsFolder: path.join(process.cwd(), 'src/config/db/migrations'),
    });
    if (receipt && empty) {
      await client.execute(
        'CREATE TABLE __waffo_acceptance_guard (id INTEGER PRIMARY KEY, purpose TEXT NOT NULL, safety_token TEXT NOT NULL)'
      );
      await client.execute({
        sql: 'INSERT INTO __waffo_acceptance_guard VALUES (1, ?, ?)',
        args: [receipt.purpose, receipt.safetyToken],
      });
    }
    const journal = await client.execute(
      'SELECT COUNT(*) AS count FROM __drizzle_migrations'
    );
    const migrationJournal = JSON.parse(
      await readFile(
        path.join(process.cwd(), 'src/config/db/migrations/meta/_journal.json'),
        'utf8'
      )
    );
    if (Number(journal.rows[0].count) !== migrationJournal.entries.length)
      throw new Error('Expected all recorded payment migrations');
    return {
      url,
      authToken,
      database,
      client,
      connect,
      remote: Boolean(receipt),
      runId: randomUUID().slice(0, 8),
    };
  } catch (error) {
    client.close();
    throw error;
  }
}
