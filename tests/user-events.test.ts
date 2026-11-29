import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { eq } from 'drizzle-orm';
import { filterEventDetail, events } from '../src/config/events';
import {
  user,
  userEvent,
  aiTask,
  order,
  credit,
} from '../src/config/db/schema';
import {
  recordEvent,
  linkVisitor,
  recordTaskEvent,
  recordOrderEvents,
} from '../src/shared/services/user-events';
import {
  receiveClientEvent,
  eventRateAllowed,
} from '../src/shared/services/client-events';
import { getUserActivity } from '../src/shared/models/admin-user-detail';
import { db } from '../src/core/db';
import { createAITask, updateAITaskById } from '../src/shared/models/ai_task';
import {
  createOrder,
  updateOrderInTransaction,
} from '../src/shared/models/order';

async function fixture() {
  const client = createClient({ url: 'file::memory:' });
  const database = drizzle(client);
  await migrate(database, { migrationsFolder: 'src/config/db/migrations' });
  await database
    .insert(user)
    .values({ id: 'test', email: 'events@example.test', name: 'Events' });
  return { client, database };
}
test('internal/QA cookies and administrative paths do not enter the public acquisition ledger', async () => {
  const { client, database } = await fixture();
  try {
    const visitorId = randomUUID();
    const internal = await receiveClientEvent(
      request(
        'visit',
        { path: '/', source: 'chatgpt.com' },
        { cookie: `gmt_internal=1; gmt_vid=${visitorId}` }
      ),
      async () => null,
      database
    );
    assert.equal(internal.status, 204);
    const admin = await receiveClientEvent(
      request(
        'visit',
        { path: '/zh/admin/users', source: 'google' },
        { cookie: `gmt_vid=${visitorId}` }
      ),
      async () => null,
      database
    );
    assert.equal(admin.status, 204);
    assert.equal((await database.select().from(userEvent)).length, 0);
  } finally {
    client.close();
  }
});
function request(
  kind: string,
  detail: unknown = {},
  options: { ip?: string; cookie?: string; origin?: string; ua?: string } = {}
) {
  return new Request('http://localhost/api/events', {
    method: 'POST',
    headers: {
      origin: options.origin || 'http://localhost',
      'content-type': 'application/json',
      'x-forwarded-for': options.ip || randomUUID(),
      cookie: options.cookie || '',
      'user-agent': options.ua || 'Selftest Browser',
    },
    body: JSON.stringify({ kind, detail }),
  });
}

test('registry, server-only restrictions, origin, authentication and bounded flat detail', async () => {
  const { client, database } = await fixture();
  try {
    const signed = async () => ({ id: 'test' });
    assert.equal(
      (await receiveClientEvent(request('__proto__'), signed, database)).status,
      400
    );
    assert.equal(
      (await receiveClientEvent(request('unknown'), signed, database)).status,
      400
    );
    for (const [kind, config] of Object.entries(events)) {
      if (!config.client)
        assert.equal(
          (await receiveClientEvent(request(kind), signed, database)).status,
          400
        );
    }
    assert.equal(
      (
        await receiveClientEvent(
          request('pricing_view', {}, { origin: 'https://evil.test' }),
          signed,
          database
        )
      ).status,
      403
    );
    assert.equal(
      (
        await receiveClientEvent(
          request('pricing_view'),
          async () => null,
          database
        )
      ).status,
      401
    );
    const detail = filterEventDetail('generate_start', {
      tool: 'g'.repeat(250),
      background: true,
      padding: 2,
      taskId: ['nested'],
      mode: {},
      prompt: 'private',
      image: 'secret',
      inputType: 'https://private.test/image.jpg',
    });
    assert.equal(detail.tool, 'g'.repeat(200));
    assert.deepEqual(Object.keys(detail), ['tool', 'background', 'padding']);
    assert(Object.keys(detail).length <= 10);
    assert.equal(
      filterEventDetail('visit', { path: '/?secret=1#fragment' }).path,
      '/'
    );
    assert.equal(
      (
        await receiveClientEvent(
          request('plan_selected', { planId: 'standard', picture: 'secret' }),
          signed,
          database
        )
      ).status,
      204
    );
    const [row] = await database.select().from(userEvent);
    assert.equal(row.detail, '{"planId":"standard"}');
  } finally {
    client.close();
  }
});

test('limiting keys use IP and user+kind, independent of cookies and changing IP', async () => {
  const ip = randomUUID();
  for (let i = 0; i < 60; i++) assert(eventRateAllowed(ip, undefined, 'visit'));
  assert(!eventRateAllowed(ip, undefined, 'visit'));
  const userId = randomUUID();
  for (let i = 0; i < 20; i++)
    assert(eventRateAllowed(randomUUID(), userId, 'plan_selected'));
  assert(!eventRateAllowed(randomUUID(), userId, 'plan_selected'));
  assert(eventRateAllowed(randomUUID(), userId, 'pricing_view'));
  const { client, database } = await fixture();
  try {
    const sharedIp = randomUUID();
    for (let i = 0; i < 60; i++)
      await receiveClientEvent(
        request(
          'invalid',
          {},
          { ip: sharedIp, cookie: `gmt_vid=${randomUUID()}` }
        ),
        async () => null,
        database
      );
    assert.equal(
      (
        await receiveClientEvent(
          request(
            'visit',
            { path: '/' },
            { ip: sharedIp, cookie: `gmt_vid=${randomUUID()}` }
          ),
          async () => null,
          database
        )
      ).status,
      429
    );
    for (let i = 0; i < 20; i++)
      assert.equal(
        (
          await receiveClientEvent(
            request('pricing_view'),
            async () => ({ id: 'test' }),
            database
          )
        ).status,
        204
      );
    assert.equal(
      (
        await receiveClientEvent(
          request('pricing_view'),
          async () => ({ id: 'test' }),
          database
        )
      ).status,
      429
    );
  } finally {
    client.close();
  }
});

test('anonymous visit is atomic once per UUID; crawler ignored; registration links once without changing original detail', async () => {
  const { client, database } = await fixture();
  try {
    const visitorId = randomUUID();
    const options = { cookie: `gmt_vid=${visitorId}` };
    const send = () =>
      receiveClientEvent(
        request(
          'visit',
          {
            path: '/ghost-mannequin?private=1',
            source: 'selftest',
            language: 'zh',
          },
          options
        ),
        async () => null,
        database
      );
    await Promise.all([send(), send(), send()]);
    let rows = await database.select().from(userEvent);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].userId, null);
    assert.equal(JSON.parse(rows[0].detail).path, '/ghost-mannequin');
    await linkVisitor(visitorId, 'test', database);
    await database
      .insert(user)
      .values({ id: 'other', email: 'other@example.test', name: 'Other' });
    await linkVisitor(visitorId, 'other', database);
    await receiveClientEvent(
      request(
        'visit',
        { path: '/' },
        { cookie: `gmt_vid=${randomUUID()}`, ua: 'Googlebot' }
      ),
      async () => null,
      database
    );
    await send();
    rows = await database.select().from(userEvent);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].userId, 'test');
  } finally {
    client.close();
  }
});

test('timeline deduplicates globally before cursor pagination and keeps legacy data in both directions', async () => {
  const { client, database } = await fixture();
  try {
    await database.insert(aiTask).values({
      id: 'done',
      userId: 'test',
      mediaType: 'image',
      provider: 'apimart',
      model: 'controlled',
      prompt: 'private',
      scene: 'apparel-ghost',
      status: 'success',
      costCredits: 0,
    });
    await database.insert(order).values({
      id: 'order',
      orderNo: 'order',
      userId: 'test',
      userEmail: 'events@example.test',
      status: 'paid',
      amount: 1200,
      currency: 'usd',
      paidAt: new Date(),
      paymentType: 'one-time',
      paymentProvider: 'stripe',
      checkoutInfo: '{}',
    });
    await recordEvent(
      { id: 'signup:test', kind: 'signup', userId: 'test' },
      database
    );
    await recordEvent(
      {
        id: 'generate_start:done',
        kind: 'generate_start',
        userId: 'test',
        detail: { taskId: 'done', tool: 'ghost' },
      },
      database
    );
    await recordEvent(
      {
        id: 'generate_success:done',
        kind: 'generate_success',
        userId: 'test',
        detail: { taskId: 'done', tool: 'ghost' },
      },
      database
    );
    await recordEvent(
      {
        id: 'paid:order',
        kind: 'payment_success',
        userId: 'test',
        detail: { orderNo: 'order' },
      },
      database
    );
    for (let i = 0; i < 45; i++)
      await recordEvent({ kind: 'login', userId: 'test' }, database);
    for (const direction of ['asc', 'desc']) {
      let cursor: string | undefined;
      const rows = [];
      do {
        const page = await getUserActivity('test', direction, cursor, database);
        rows.push(...page.rows);
        cursor = page.next;
      } while (cursor);
      assert.equal(new Set(rows.map((r) => r.key)).size, rows.length);
      assert.equal(rows.filter((r) => r.kind === 'signup').length, 1);
      assert.equal(
        rows.filter((r) => r.kind === 'task' || r.kind === 'order_paid').length,
        0
      );
      assert.equal(rows.filter((r) => r.first).length, 2);
      assert(rows.some((r) => r.kind === 'order_created')); // legacy unsuppressed order creation
      assert(
        rows
          .find((r) => r.kind === 'generate_success')
          ?.href?.startsWith('/admin/ai-tasks?taskId=')
      );
      assert(!/private|\.jpg|X-Amz/.test(JSON.stringify(rows)));
    }
    await database.delete(userEvent);
    const history = await getUserActivity('test', 'asc', undefined, database);
    assert(history.rows.some((r) => r.kind === 'task'));
    assert(history.rows.some((r) => r.kind === 'order_paid'));
    assert(history.rows.some((r) => r.kind === 'signup'));
  } finally {
    client.close();
  }
});

test('missing event table never interrupts real generation or atomic payment ledger operations', async () => {
  assert.equal(process.env.DATABASE_PROVIDER, 'sqlite');
  assert.match(process.env.DATABASE_URL || '', /^file:\/private\/tmp\//);
  const database = db();
  const id = randomUUID();
  await database
    .insert(user)
    .values({ id, email: `${id}@example.test`, name: 'Fault isolation' });
  await database.run('ALTER TABLE user_event RENAME TO user_event_unavailable');
  try {
    assert.equal(await recordEvent({ kind: 'login', userId: id }), false);
    const task = await createAITask({
      id: randomUUID(),
      userId: id,
      mediaType: 'image',
      provider: 'internal',
      model: 'controlled',
      prompt: '',
      scene: 'apparel-ghost',
      status: 'pending',
      costCredits: 0,
    });
    assert(task.id);
    const finished = await updateAITaskById(task.id, { status: 'success' });
    assert.equal(finished.status, 'success');
    const orderNo = randomUUID();
    await createOrder({
      id: randomUUID(),
      orderNo,
      userId: id,
      userEmail: `${id}@example.test`,
      status: 'pending',
      amount: 1200,
      currency: 'usd',
      paymentType: 'one-time',
      paymentProvider: 'stripe',
      checkoutInfo: '{}',
    });
    const result = await updateOrderInTransaction({
      orderNo,
      updateOrder: { status: 'paid', paidAt: new Date() },
      newCredit: {
        id: randomUUID(),
        userId: id,
        orderNo,
        transactionNo: randomUUID(),
        transactionType: 'grant',
        credits: 10,
        remainingCredits: 10,
        status: 'active',
      },
    });
    assert.equal(result.order.status, 'paid');
    assert.equal(result.credit.credits, 10);
  } finally {
    await database.run(
      'ALTER TABLE user_event_unavailable RENAME TO user_event'
    );
    await database.delete(user).where(eq(user.id, id));
  }
});

test('failure refunds and purchase/refund receipts deduplicate ledger fallbacks and repeated notifications', async () => {
  const { client, database } = await fixture();
  try {
    const [consumption] = await database
      .insert(credit)
      .values({
        id: 'consume',
        userId: 'test',
        transactionNo: 'consume',
        transactionType: 'consume',
        transactionScene: 'apparel-ghost',
        credits: -2,
        remainingCredits: 0,
        status: 'deleted',
      })
      .returning();
    const [failed] = await database
      .insert(aiTask)
      .values({
        id: 'failed',
        userId: 'test',
        mediaType: 'image',
        provider: 'apimart',
        model: 'controlled',
        prompt: 'private',
        scene: 'apparel-ghost',
        status: 'failed',
        costCredits: 2,
        creditId: consumption.id,
        failureReason: 'timeout',
        options: '{}',
      })
      .returning();
    await recordTaskEvent(failed, 'generate_failed', database);
    await recordTaskEvent(failed, 'generate_failed', database);
    await database.insert(order).values({
      id: 'refunded',
      orderNo: 'refunded',
      userId: 'test',
      status: 'refunded',
      amount: 1299,
      currency: 'usd',
      paymentProvider: 'stripe',
      checkoutInfo: '{}',
      paidAt: new Date(),
      refundedAt: new Date(),
      refundCredits: 8,
    });
    await database.insert(credit).values([
      {
        id: 'purchase',
        userId: 'test',
        orderNo: 'refunded',
        transactionNo: 'payment-grant-refunded',
        transactionType: 'grant',
        transactionScene: 'payment',
        credits: 10,
        remainingCredits: 0,
        status: 'revoked',
      },
      {
        id: 'clawback',
        userId: 'test',
        orderNo: 'refunded',
        transactionNo: 'refund-clawback-refunded',
        transactionType: 'consume',
        transactionScene: 'refund_clawback',
        credits: -8,
        remainingCredits: 0,
        status: 'active',
      },
    ]);
    await recordOrderEvents('refunded', database);
    await recordOrderEvents('refunded', database);
    const { rows } = await getUserActivity('test', 'asc', undefined, database);
    assert.equal(rows.filter((r) => r.kind === 'generate_failed').length, 1);
    assert.equal(
      rows.find((r) => r.kind === 'generate_failed')?.detail?.returnedCredits,
      2
    );
    assert(
      !rows.some(
        (r) =>
          r.kind === 'task' ||
          r.kind === 'credit_return' ||
          r.kind === 'order_refunded' ||
          r.kind === 'order_paid' ||
          (r.kind === 'credit' && r.reference !== 'consume')
      )
    );
    assert.equal(rows.filter((r) => r.kind === 'refund').length, 1);
    assert.equal(
      rows.find((r) => r.kind === 'refund')?.detail?.reclaimedCredits,
      8
    );
    assert.equal(rows.filter((r) => r.kind === 'credits_granted').length, 1);
  } finally {
    client.close();
  }
});

test('origin accepts request or configured public origin; missing origin requires same-origin fetch metadata', async () => {
  const { envConfigs } = await import('../src/config');
  const { client, database } = await fixture();
  await database.insert(user).values({
    id: 'origin-test',
    email: 'origin@example.test',
    name: 'Origin',
  });
  const original = envConfigs.app_url;
  envConfigs.app_url = 'https://public.example.test/base';
  try {
    const send = async (origin: string | null, site?: string) => {
      const req = request('pricing_view');
      if (origin === null) req.headers.delete('origin');
      else req.headers.set('origin', origin);
      if (site) req.headers.set('sec-fetch-site', site);
      return (
        await receiveClientEvent(
          req,
          async () => ({ id: 'origin-test' }),
          database
        )
      ).status;
    };
    assert.equal(await send('http://localhost'), 204);
    assert.equal(await send('https://public.example.test', 'same-origin'), 204);
    assert.equal(await send(null, 'same-origin'), 204);
    for (const site of [undefined, 'same-site', 'cross-site', 'none'])
      assert.equal(await send(null, site), 403);
    assert.equal(await send('https://evil.test', 'same-origin'), 403);
    assert.equal(await send('null', 'same-origin'), 403);
    assert.equal(await send(''), 403);
    assert.equal(await send('https://public.example.test.evil.test'), 403);
    assert.equal(await send('https://public.example.test', 'cross-site'), 403);
    envConfigs.app_url = 'invalid-url';
    assert.equal(await send('https://public.example.test'), 403);
    assert.equal(await send('http://localhost'), 204);
  } finally {
    envConfigs.app_url = original;
    client.close();
  }
});

test('timeline descriptions in en/zh omit internal IDs and ledger codes while retaining order numbers', async () => {
  const { readFileSync } = await import('node:fs');
  const { userActivityDescription } = await import(
    '../src/shared/lib/user-activity-description'
  );
  const id = randomUUID();
  const base = { key: id, at: new Date(), reference: id };
  for (const locale of ['en', 'zh']) {
    const messages = JSON.parse(
      readFileSync(
        `src/config/locale/messages/${locale}/admin/users.json`,
        'utf8'
      )
    ).detail;
    const translate = (key: string) =>
      key.split('.').reduce((value, part) => value[part], messages);
    assert.equal(
      userActivityDescription(
        {
          ...base,
          kind: 'credit',
          status: 'consume',
          amount: -1,
          scene: 'apparel-ghost',
        },
        translate
      ),
      '-1 · ghost'
    );
    assert.equal(
      userActivityDescription(
        { ...base, kind: 'credit', status: 'grant', amount: 12 },
        translate
      ),
      '12'
    );
    assert.equal(
      userActivityDescription({ ...base, kind: 'task' }, translate),
      ''
    );
    const text = userActivityDescription(
      {
        ...base,
        kind: 'credits_granted',
        detail: { creditId: id, credits: 12, scene: 'trial' },
      },
      translate
    );
    assert.equal(text, `12 · ${messages.values.scene.trial}`);
    assert(!text.includes(id));
    assert.equal(
      userActivityDescription(
        {
          ...base,
          kind: 'download',
          detail: { taskId: id, tool: 'ghost', scope: 'bundle' },
        },
        translate
      ),
      `ghost · ${messages.values.scope.bundle}`
    );
    assert.equal(
      userActivityDescription(
        {
          ...base,
          kind: 'generate_failed',
          detail: { taskId: id, reason: 'timeout' },
        },
        translate
      ),
      messages.values.reason.timeout
    );
    assert.equal(
      userActivityDescription(
        {
          ...base,
          kind: 'checkout_start',
          detail: { orderNo: id, planId: id },
        },
        translate
      ),
      id
    );
    assert.equal(
      userActivityDescription(
        { ...base, kind: 'visit', detail: { source: id } },
        translate
      ),
      ''
    );
    assert.equal(
      userActivityDescription(
        { ...base, kind: 'credits_granted', detail: { scene: 'grant' } },
        translate
      ),
      messages.unknown
    );
  }
});
