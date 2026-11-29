import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient } from '@libsql/client';
import {
  validatePaymentTestReceipt,
  checkPaymentTestDatabaseOwnership,
} from './helpers/waffo-test-database';

const receipt = {
  purpose: 'waffo-payment-acceptance',
  databaseName: 'waffo-payment-sandbox-20261005-abcdef12',
  createdEmpty: true,
  url: 'libsql://waffo-payment-sandbox-20261005-abcdef12-example.turso.io',
  authToken: 'synthetic-not-a-token',
  safetyToken: '01234567-89ab-cdef-0123-456789abcdef',
} as const;

test('remote receipt accepts only an explicitly named isolated Turso payment sandbox', () => {
  assert.equal(validatePaymentTestReceipt(receipt), receipt);
  for (const change of [
    { purpose: 'production' },
    { createdEmpty: false },
    { databaseName: 'yds' },
    { url: 'libsql://yds-example.turso.io' },
    { url: 'https://waffo-payment-sandbox-20261005-abcdef12-example.turso.io' },
    { url: receipt.url + '.example.invalid' },
    { url: receipt.url + '?token=wrong' },
    { safetyToken: '' },
    { authToken: '' },
  ])
    assert.throws(() => validatePaymentTestReceipt({ ...receipt, ...change }));
});

test('nonempty unknown database is rejected without altering any data', async () => {
  const client = createClient({ url: 'file::memory:' });
  try {
    assert.equal(
      await checkPaymentTestDatabaseOwnership(client, receipt),
      true
    );
    await client.execute('CREATE TABLE user_data (value TEXT)');
    await client.execute("INSERT INTO user_data VALUES ('preserve-me')");
    await assert.rejects(
      checkPaymentTestDatabaseOwnership(client, receipt),
      /Refusing nonempty/
    );
    assert.equal(
      (await client.execute('SELECT value FROM user_data')).rows[0].value,
      'preserve-me'
    );
    await client.execute(
      'CREATE TABLE __waffo_acceptance_guard (id INTEGER PRIMARY KEY, purpose TEXT, safety_token TEXT)'
    );
    await client.execute({
      sql: 'INSERT INTO __waffo_acceptance_guard VALUES (1, ?, ?)',
      args: [receipt.purpose, 'another-owner'],
    });
    await assert.rejects(
      checkPaymentTestDatabaseOwnership(client, receipt),
      /marker mismatch/
    );
    await client.execute({
      sql: 'UPDATE __waffo_acceptance_guard SET safety_token = ?',
      args: [receipt.safetyToken],
    });
    assert.equal(
      await checkPaymentTestDatabaseOwnership(client, receipt),
      false
    );
    assert.equal(
      (await client.execute('SELECT value FROM user_data')).rows[0].value,
      'preserve-me'
    );
  } finally {
    client.close();
  }
});
