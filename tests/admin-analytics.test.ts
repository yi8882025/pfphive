import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import * as schema from '../src/config/db/schema.sqlite';
import { getAdminAnalytics } from '../src/shared/models/admin-analytics';
import {
  analyticsWindow,
  conversionRate,
} from '../src/shared/lib/admin-analytics';
import { seedAnalytics } from './fixtures/admin-analytics';

const now = new Date('2026-10-12T03:00:00Z');

test('Beijing custom dates, rolling windows, invalid dates and zero denominators', () => {
  const window = analyticsWindow(
    { period: 'custom', from: '2026-10-01', to: '2026-10-02' },
    now
  );
  assert.equal(window.start.toISOString(), '2026-09-30T16:00:00.000Z');
  assert.equal(window.end.toISOString(), '2026-10-02T15:59:59.999Z');
  assert.equal(
    analyticsWindow({ period: '24h' }, now).start.toISOString(),
    '2026-10-11T03:00:00.000Z'
  );
  assert.equal(
    analyticsWindow(
      { period: 'custom', from: '2026-02-30', to: '2026-10-02' },
      now
    ).invalid,
    true
  );
  assert.equal(
    analyticsWindow(
      { period: 'custom', from: '2026-10-12', to: '2026-10-01' },
      now
    ).invalid,
    true
  );
  assert.equal(conversionRate(0, 0), '—');
});

test('SQL cohort deduplication, currency separation, net credits, dimensions and zero-filled Beijing trend', async () => {
  const dir = await mkdtemp(`${tmpdir()}/admin-analytics-`);
  const client = createClient({ url: `file:${dir}/test.db` });
  const database = drizzle(client);
  try {
    await migrate(database, { migrationsFolder: 'src/config/db/migrations' });
    await seedAnalytics(database, schema, now);
    const data = await getAdminAnalytics({}, database, now, 'sqlite');
    assert.deepEqual(data.funnel, {
      registered: 10,
      verified: 8,
      generated: 6,
      checkout: 4,
      paid: 2,
    });
    assert.deepEqual(
      data.groups.find((row) => row.value === 'google'),
      {
        value: 'google',
        registered: 5,
        verified: 4,
        generated: 3,
        checkout: 2,
        paid: 1,
      }
    );
    assert.deepEqual(data.users, { total: 12, verified: 9 });
    assert.deepEqual(data.revenue, [
      { currency: 'CNY', amount: 2400, orders: 2 },
      { currency: 'USD', amount: 2400, orders: 2 },
    ]);
    assert.equal(data.consumption, 30);
    assert.deepEqual(data.tasks, { total: 8, succeeded: 6, failed: 2 });
    assert.equal(data.trend.length, 30);
    assert.equal(data.trend.at(-1)?.day, '2026-10-12');
    assert.equal(
      data.trend.reduce((sum, row) => sum + row.paid, 0),
      4
    );
    const filtered = await getAdminAnalytics(
      { source: 'google', language: 'en', group: 'language' },
      database,
      now,
      'sqlite'
    );
    assert.equal(filtered.funnel.registered, 5);
    assert.equal(filtered.groups[0].value, 'en');
    assert.equal(filtered.revenue.length, 1);
    const emptySource = await getAdminAnalytics(
      { source: '', period: 'custom', from: '2026-08-01', to: '2026-09-30' },
      database,
      now,
      'sqlite'
    );
    assert.equal(emptySource.funnel.registered, 2);
    assert.equal(emptySource.groups[0].value, '');
    const empty = await getAdminAnalytics(
      { source: 'absent' },
      database,
      now,
      'sqlite'
    );
    assert.equal(empty.funnel.paid, 0);
    assert.equal(empty.groups.length, 0);
    assert.ok(
      empty.trend.every((row) => !row.registered && !row.paid && !row.generated)
    );
    // UTC date differs: 16:01 UTC belongs to the following Beijing day.
    await database
      .insert(schema.user)
      .values({
        id: 'boundary',
        name: 'Boundary',
        email: 'boundary@example.invalid',
        createdAt: new Date('2026-10-10T16:01:00Z'),
        updatedAt: now,
      });
    const boundary = await getAdminAnalytics(
      { source: '', period: 'custom', from: '2026-10-11', to: '2026-10-11' },
      database,
      now,
      'sqlite'
    );
    assert.equal(boundary.funnel.registered, 1);
    assert.equal(
      boundary.trend.find((row) => row.day === '2026-10-11')?.registered,
      1
    );
  } finally {
    client.close();
    await rm(dir, { recursive: true, force: true });
  }
});
