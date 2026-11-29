import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import {
  getAdminUserDetail,
  getUserActivity,
  parseActivityCursor,
} from '../src/shared/models/admin-user-detail';

async function fixture() {
  const client = createClient({ url: 'file::memory:' });
  await client.executeMultiple(`
    create table user_event (id text primary key, user_id text, visitor_id text, kind text, detail text, source text, created_at integer);
    create table user (id text, name text, email text, email_verified integer, created_at integer, utm_source text, locale text, image text);
    create table credit (id text, user_id text, transaction_type text, transaction_scene text, credits integer, remaining_credits integer, status text, created_at integer, updated_at integer, expires_at integer, metadata text, order_no text);
    create table "order" (order_no text, user_id text, status text, amount integer, currency text, payment_amount integer, payment_currency text, created_at integer, updated_at integer, paid_at integer, checkout_info text, refunded_at integer, refund_amount integer);
    create table ai_task (id text, user_id text, created_at integer, status text, cost_credits integer, scene text, processing_mode text, failure_reason text, credit_id text, prompt text, options text, task_result text);
    insert into user values ('buyer','Buyer','buyer@example.test',1,1000,'google','en','https://private.r2.test/customer.jpg?X-Amz-Signature=poison');
    insert into user values ('signup','Signup','signup@example.test',0,1000,'','zh',null);
    insert into credit values ('grant','buyer','grant','payment',100,100,'active',2000,2000,null,'https://private.r2.test/secret.jpg',null);
    insert into credit values ('expired','buyer','grant','gift',25,25,'active',2000,2000,3000,null,null);
    insert into credit values ('consume','buyer','consume',null,-4,0,'deleted',3000,5000,null,null,null);
    insert into "order" values ('USD','buyer','paid',1200,'usd',1000,'usd',2000,2000,2500,'https://private.r2.test/secret.jpg',null,null);
    insert into "order" values ('CNY','buyer','refunded',8000,'cny',7000,'cny',2000,6000,2500,'secret',5500,7000);
    insert into "order" values ('pending','buyer','pending',9900,'usd',null,null,2000,2000,null,'secret',null,null);
    insert into ai_task values ('failed','buyer',3000,'failed',4,'apparel-ghost','basic','timeout','consume','private prompt','https://private.r2.test/secret.jpg','https://private.r2.test/result.jpg');
    insert into ai_task values ('success','buyer',3000,'success',4,'apparel-flatlay','standard',null,null,'private prompt','secret','secret');
  `);
  for (let i = 0; i < 45; i++) {
    await client.execute({
      sql: "insert into credit (id,user_id,transaction_type,credits,remaining_credits,status,created_at,updated_at) values (?,'buyer','grant',1,0,'active',3000,3000)",
      args: [`tie-${String(i).padStart(3, '0')}`],
    });
  }
  return { client, database: drizzle(client) };
}

test('summary isolates users, groups actual paid currencies, excludes expired balance and private data', async () => {
  const { client, database } = await fixture();
  try {
    const detail = await getAdminUserDetail('buyer', database);
    assert.equal(detail!.balance, 100);
    assert.equal(detail!.orders, 3);
    assert.deepEqual(detail!.generations, { total: 2, success: 1, failed: 1 });
    assert.deepEqual(
      detail!.payments.sort((a, b) => a.currency.localeCompare(b.currency)),
      [{ currency: 'usd', amount: 1000 }]
    );
    assert.deepEqual(detail!.refunds, [{ currency: 'cny', amount: 7000 }]);
    assert(!/r2|\.jpg|X-Amz|private prompt/.test(JSON.stringify(detail)));
    const signup = await getAdminUserDetail('signup', database);
    assert.equal(signup!.balance, 0);
    assert.deepEqual(signup!.payments, []);
    assert.equal(await getAdminUserDetail('missing', database), null);
  } finally {
    client.close();
  }
});

test('both cursor directions cover tied events exactly once and expose proved failure refund', async () => {
  const { client, database } = await fixture();
  try {
    const lists: string[][] = [];
    for (const order of ['asc', 'desc']) {
      let cursor: string | undefined;
      const keys: string[] = [];
      do {
        const result = await getUserActivity('buyer', order, cursor, database);
        assert(result.rows.length <= 20);
        assert(!/r2|\.jpg|X-Amz|private prompt/.test(JSON.stringify(result)));
        keys.push(...result.rows.map((row) => row.key));
        const task = result.rows.find((row) => row.key === 'task:failed');
        if (task) assert.equal(task.refunded, 4);
        cursor = result.next;
      } while (cursor);
      assert.equal(keys.length, new Set(keys).size);
      assert(keys.includes('credit_return:consume'));
      assert(keys.includes('order_refunded:CNY'));
      lists.push(keys);
    }
    assert.deepEqual(lists[0], lists[1].reverse());
    const signup = await getUserActivity('signup', 'desc', undefined, database);
    assert.deepEqual(
      signup.rows.map((row) => row.kind),
      ['signup']
    );
    assert.equal(parseActivityCursor('bad'), undefined);
    assert.equal(parseActivityCursor('Infinity~x'), undefined);
  } finally {
    client.close();
  }
});
