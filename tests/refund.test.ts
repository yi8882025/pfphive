import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { credit, order, user } from '@/config/db/schema';
import { refundOrder, settleRefund } from '@/shared/models/refund';
import {
  RefundRejectedError,
  type PaymentProvider,
  type PaymentRefund,
} from '@/extensions/payment/types';
import { creditDescription } from '@/shared/lib/credit-description';
import { readFileSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const receipt: PaymentRefund = {
  refundId: 're_fixture',
  status: 'succeeded',
  amount: 1000,
  currency: 'usd',
  refundedAt: new Date('2026-10-12T01:00:00Z'),
};
async function fixture(remaining = 100) {
  const directory = await mkdtemp(path.join(tmpdir(), 'refund-ledger-'));
  const client = createClient({ url: `file:${directory}/ledger.sqlite` });
  const database = drizzle(client);
  await migrate(database, { migrationsFolder: 'src/config/db/migrations' });
  await database
    .insert(user)
    .values({ id: 'buyer', name: 'Buyer', email: 'buyer@example.invalid' });
  await database.insert(order).values({
    id: 'order',
    orderNo: 'order',
    userId: 'buyer',
    status: 'paid',
    amount: 1000,
    currency: 'usd',
    paymentProvider: 'stripe',
    checkoutInfo: '{}',
    paymentType: 'one-time',
  });
  await database.insert(credit).values([
    {
      id: 'grant',
      userId: 'buyer',
      orderNo: 'order',
      transactionNo: 'legacy-grant',
      transactionType: 'grant',
      credits: 100,
      remainingCredits: remaining,
      status: 'active',
    },
    {
      id: 'gift',
      userId: 'buyer',
      transactionNo: 'unrelated',
      transactionType: 'grant',
      credits: 50,
      remainingCredits: 50,
      status: 'active',
    },
  ]);
  const provider = (refundPayment: PaymentProvider['refundPayment']) =>
    ({ name: 'stripe', refundPayment }) as PaymentProvider;
  const saved = async () => (await database.select().from(order))[0];
  const ledger = async () => database.select().from(credit);
  return { client, database, provider, saved, ledger };
}
for (const remaining of [100, 40, 0])
  test(`full refund reclaims only original remaining credits (${remaining})`, async () => {
    const f = await fixture(remaining);
    try {
      const result = await refundOrder(
        'order',
        f.provider(async () => receipt),
        false,
        f.database
      );
      assert.equal(result.status, 'refunded');
      assert.equal(result.refundCredits, remaining);
      assert.equal(result.refundedAt.getTime(), receipt.refundedAt!.getTime());
      const ledger = await f.ledger();
      assert.equal(ledger.find((r) => r.id === 'grant')!.status, 'revoked');
      assert.equal(ledger.find((r) => r.id === 'gift')!.remainingCredits, 50);
      assert.equal(
        ledger.find((r) => r.transactionScene === 'refund_clawback')!.credits,
        remaining ? -remaining : 0
      );
      assert(ledger.every((r) => r.remainingCredits >= 0));
    } finally {
      f.client.close();
    }
  });
test('two overlapping admin commands call the provider exactly once', async () => {
  const f = await fixture();
  let release!: () => void;
  let started!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  let calls = 0;
  const provider = f.provider(async () => {
    calls++;
    started();
    await wait;
    return receipt;
  });
  try {
    const first = refundOrder('order', provider, false, f.database);
    await ready;
    await assert.rejects(refundOrder('order', provider, false, f.database));
    release();
    await first;
    assert.equal(calls, 1);
    assert.equal((await f.ledger()).length, 3);
  } finally {
    release();
    f.client.close();
  }
});
test('explicit provider rejection restores paid and preserves all credits', async () => {
  for (const thrown of [false, true]) {
    const f = await fixture();
    try {
      await assert.rejects(
        refundOrder(
          'order',
          f.provider(async () => {
            if (thrown) throw new RefundRejectedError('declined');
            return { ...receipt, status: 'failed', failureReason: 'declined' };
          }),
          false,
          f.database
        ),
        /declined/
      );
      assert.equal((await f.saved()).status, 'paid');
      assert.equal((await f.saved()).refundError, 'declined');
      assert.equal((await f.ledger()).length, 2);
      assert.equal(
        (await f.ledger()).find((r) => r.id === 'grant')!.remainingCredits,
        100
      );
    } finally {
      f.client.close();
    }
  }
});
test('verified notification races with admin completion and duplicates debit once', async () => {
  const f = await fixture(40);
  try {
    await refundOrder(
      'order',
      f.provider(async () => {
        await settleRefund('order', receipt, f.database);
        return receipt;
      }),
      false,
      f.database
    );
    await settleRefund(
      'order',
      { ...receipt, refundId: 'evt_duplicate' },
      f.database
    );
    assert.equal(
      (await f.ledger()).filter((r) => r.transactionScene === 'refund_clawback')
        .length,
      1
    );
    assert.equal((await f.saved()).refundCredits, 40);
  } finally {
    f.client.close();
  }
});
test('ledger insert failure rolls back every settlement write', async () => {
  const f = await fixture();
  try {
    await f.client.execute(
      "CREATE TRIGGER fail_refund BEFORE INSERT ON credit WHEN NEW.transaction_scene = 'refund_clawback' BEGIN SELECT RAISE(ABORT, 'ledger failure'); END"
    );
    await assert.rejects(
      settleRefund('order', receipt, f.database),
      (error: any) => String(error.cause).includes('ledger failure')
    );
    assert.equal((await f.saved()).status, 'paid');
    assert.equal((await f.saved()).refundedAt, null);
    assert.equal(
      (await f.ledger()).find((r) => r.id === 'grant')!.remainingCredits,
      100
    );
  } finally {
    f.client.close();
  }
});
test('unknown provider response retains claim until verified notification', async () => {
  const f = await fixture();
  try {
    await assert.rejects(
      refundOrder(
        'order',
        f.provider(async () => {
          throw new Error('timeout');
        }),
        false,
        f.database
      )
    );
    assert.equal((await f.saved()).status, 'refunding');
    assert.equal((await f.ledger()).length, 2);
    await settleRefund('order', receipt, f.database);
    assert.equal((await f.saved()).status, 'refunded');
  } finally {
    f.client.close();
  }
});
test('partial amount and wrong currency cannot change the ledger', async () => {
  const f = await fixture();
  try {
    for (const invalid of [
      { ...receipt, amount: 500 },
      { ...receipt, currency: 'eur' },
    ])
      await assert.rejects(settleRefund('order', invalid, f.database));
    assert.equal((await f.saved()).status, 'paid');
    assert.equal((await f.ledger()).length, 2);
  } finally {
    f.client.close();
  }
});
test('refund credit descriptions are available in every customer language', () => {
  for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
    const messages = JSON.parse(
      readFileSync(
        `src/config/locale/messages/${locale}/settings/credits.json`,
        'utf8'
      )
    );
    assert(messages.fields.refund_description);
    assert.equal(
      creditDescription(
        { transactionScene: 'refund_clawback', description: 'raw' },
        'trial',
        messages.fields.refund_description
      ),
      messages.fields.refund_description
    );
  }
});

test('manual fallback records only local refund and stays idempotent with notification', async () => {
  const f = await fixture(40);
  try {
    await f.database.update(order).set({ paymentProvider: 'waffo' });
    const result = await refundOrder('order', undefined, true, f.database);
    assert.equal(result.refundCredits, 40);
    await settleRefund('order', receipt, f.database);
    assert.equal((await f.ledger()).length, 3);
  } finally {
    f.client.close();
  }
});
test('pending receipt changes no credits until succeeded notification', async () => {
  const f = await fixture();
  try {
    await refundOrder(
      'order',
      f.provider(async () => ({ ...receipt, status: 'pending' })),
      false,
      f.database
    );
    assert.equal((await f.saved()).status, 'refunding');
    assert.equal((await f.saved()).refundId, receipt.refundId);
    assert.equal((await f.ledger()).length, 2);
    await settleRefund('order', receipt, f.database);
    assert.equal((await f.saved()).status, 'refunded');
  } finally {
    f.client.close();
  }
});
test('cash success with local failure preserves refunding for reconciliation', async () => {
  const f = await fixture();
  try {
    await f.client.execute(
      "CREATE TRIGGER fail_refund BEFORE INSERT ON credit WHEN NEW.transaction_scene = 'refund_clawback' BEGIN SELECT RAISE(ABORT, 'ledger failure'); END"
    );
    await assert.rejects(
      refundOrder(
        'order',
        f.provider(async () => receipt),
        false,
        f.database
      )
    );
    assert.equal((await f.saved()).status, 'refunding');
    assert.equal((await f.ledger()).length, 2);
    await f.client.execute('DROP TRIGGER fail_refund');
    await settleRefund('order', receipt, f.database);
    assert.equal((await f.saved()).refundCredits, 100);
  } finally {
    f.client.close();
  }
});
