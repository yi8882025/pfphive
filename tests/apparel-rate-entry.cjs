const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { eq } = require('drizzle-orm');
const {
  user,
  order,
  aiTask,
  credit,
  userEvent,
} = require('@/config/db/schema');
const {
  reserveApparel,
  releaseApparel,
  renewApparel,
  claimApparel,
} = require('@/shared/services/apparel-rate');
const { ApparelRateLimitError } = require('@/shared/lib/apparel-rate-error');
const { POST: batch } = require('@/app/api/apparel/batch-reserve/route');
const { POST: generate } = require('@/app/api/apparel/generate/route');
const { inputKeyPrefix } = require('@/shared/services/apparel');
const { toolConfigs } = require('@/config/apparel');
const { SINGLE_IMAGE_PRODUCT_ID } = require('@/shared/lib/single-image');
const req = (body) =>
  new Request('http://localhost/api', {
    method: 'POST',
    body: JSON.stringify(body),
  });

exports.main = async () => {
  const db = global.__rateDb;
  let passed = 0;
  const check = async (name, fn) => {
    await fn();
    passed++;
    console.log('PASS', name);
  };
  async function account(payment) {
    const id = randomUUID();
    await db.insert(user).values({
      id,
      name: 'Local rate fixture',
      email: `${id}@example.test`,
      emailVerified: true,
    });
    await db.insert(credit).values({
      id: randomUUID(),
      userId: id,
      transactionNo: randomUUID(),
      transactionType: 'grant',
      credits: 500,
      remainingCredits: 500,
      status: 'active',
    });
    if (payment)
      await db.insert(order).values({
        id: randomUUID(),
        orderNo: randomUUID(),
        userId: id,
        userEmail: `${id}@example.test`,
        status: 'paid',
        amount: 1499,
        currency: 'usd',
        productId: 'credits-300',
        paymentType: 'one-time',
        paymentProvider: 'stripe',
        checkoutInfo: '{}',
        paidAt: new Date(),
        ...payment,
      });
    return id;
  }
  async function tasks(id, times) {
    await db.insert(aiTask).values(
      times.map((at) => ({
        id: randomUUID(),
        userId: id,
        mediaType: 'image',
        provider: 'synthetic',
        model: 'local',
        prompt: '',
        scene: 'apparel-ghost',
        costCredits: 0,
        status: 'success',
        createdAt: new Date(at),
        updatedAt: new Date(at),
      }))
    );
  }
  const originalNow = Date.now;
  const now = originalNow();
  Date.now = () => now;
  const paid = await account({});
  try {
    await check(
      'paid account admits 200 and blocks the 201st with exact metadata',
      async () => {
        for (let i = 0; i < 20; i++)
          assert.equal((await reserveApparel(paid, 10)).length, 10);
        await assert.rejects(
          () => reserveApparel(paid, 1),
          (e) =>
            e instanceof ApparelRateLimitError &&
            e.detail.limit === 200 &&
            e.detail.held === 200 &&
            e.detail.remaining === 0 &&
            e.detail.retryAfterSeconds >= 600
        );
      }
    );
    await check(
      'trial remains at 20; paid/other-user request fields cannot upgrade it',
      async () => {
        const id = await account();
        await reserveApparel(id, 10);
        await reserveApparel(id, 10);
        global.__rateUser = { id };
        const response = await batch(
          req({ count: 1, paid: true, userId: paid, limit: 200 })
        );
        const body = await response.json();
        assert.equal(response.status, 429);
        assert.equal(body.data.limit, 20);
        assert.equal(
          response.headers.get('Retry-After'),
          String(body.data.retryAfterSeconds)
        );
        const events = await db
          .select()
          .from(userEvent)
          .where(eq(userEvent.userId, id));
        assert.equal(events.length, 1);
        const detail = JSON.parse(events[0].detail);
        assert.equal(detail.requested, 1);
        assert.equal(detail.held, 20);
        assert.equal(detail.used, 0);
      }
    );
    await check(
      'unpaid, zero-value and single-image receipts do not raise generation allowance',
      async () => {
        for (const payment of [
          { status: 'created', paidAt: null },
          { amount: 0 },
          { productId: SINGLE_IMAGE_PRODUCT_ID, amount: 50 },
        ]) {
          const id = await account(payment);
          await tasks(id, Array(20).fill(now));
          await assert.rejects(
            () => reserveApparel(id, 1),
            (e) => e.detail?.limit === 20
          );
        }
      }
    );
    await check(
      'real incident: full batch waits for enough slots, not first expiry',
      async () => {
        const id = await account();
        await tasks(id, [
          ...Array(10).fill(now - 3 * 60000),
          now - 9 * 60000,
          now - 8 * 60000,
          now - 7 * 60000,
          now - 6 * 60000,
        ]);
        await assert.rejects(
          () => reserveApparel(id, 10),
          (e) =>
            e.detail.used === 14 &&
            e.detail.remaining === 6 &&
            e.detail.retryAfterSeconds === 241
        );
        assert.equal((await reserveApparel(id, 6)).length, 6);
      }
    );
    await check(
      'paid user can continue after the original 20-image boundary',
      async () => {
        const id = await account({});
        await tasks(id, Array(20).fill(now));
        assert.equal((await reserveApparel(id, 10)).length, 10);
      }
    );
    await check(
      'expiry releases capacity at the calculated retry time',
      async () => {
        const id = await account();
        await tasks(id, Array(20).fill(now - 590000));
        let wait;
        try {
          await reserveApparel(id, 10);
        } catch (e) {
          wait = e.detail.retryAfterSeconds;
        }
        assert.equal(wait, 11);
        Date.now = () => now + wait * 1000;
        assert.equal((await reserveApparel(id, 10)).length, 10);
        Date.now = () => now;
      }
    );
    await check(
      'active reservations and renewed leases count toward wait time',
      async () => {
        const id = await account();
        const slots = [
          ...(await reserveApparel(id, 10)),
          ...(await reserveApparel(id, 10)),
        ];
        Date.now = () => now + 9 * 60000;
        await renewApparel(id, slots);
        await assert.rejects(
          () => reserveApparel(id, 1),
          (e) => e.detail.held === 20 && e.detail.retryAfterSeconds === 601
        );
        Date.now = () => now;
        await releaseApparel(id, slots[0]);
        assert.equal((await reserveApparel(id, 1)).length, 1);
      }
    );
    await check(
      'simultaneous requests cannot exceed paid capacity',
      async () => {
        const id = await account({});
        await tasks(id, Array(190).fill(now));
        const connections = [global.__rateConnect(), global.__rateConnect()];
        let outcomes;
        try {
          outcomes = await Promise.allSettled(
            connections.map((c) => reserveApparel(id, 10, c.database))
          );
        } finally {
          connections.forEach((c) => c.close());
        }
        assert.ok(
          outcomes
            .filter((r) => r.status === 'rejected')
            .every((r) => r.reason instanceof ApparelRateLimitError)
        );
        assert.equal(
          outcomes.filter((r) => r.status === 'fulfilled').length,
          1
        );
        const held = await db
          .select()
          .from(aiTask)
          .where(eq(aiTask.userId, id));
        assert.equal(held.length, 200);
      }
    );
    await check(
      'database exception returns 503, no limit event, no credit debit',
      async () => {
        const id = await account({});
        global.__rateUser = { id };
        global.__rateDb = new Proxy(db, {
          get(target, key) {
            return key === 'transaction'
              ? async () => {
                  throw new Error('private-db-data');
                }
              : Reflect.get(target, key);
          },
        });
        const log = console.error;
        const logs = [];
        console.error = (...args) => logs.push(args);
        try {
          const response = await batch(req({ count: 10 }));
          assert.equal(response.status, 503);
          assert.equal(
            (await response.json()).message,
            'generation_unavailable'
          );
          assert.equal(response.headers.get('Retry-After'), null);
          assert.ok(!JSON.stringify(logs).includes('private-db-data'));
          const single = await generate(
            req({
              tool: 'ghost',
              inputKey: inputKeyPrefix(id) + 'aaaa.jpg',
              settings: toolConfigs.ghost.defaults,
              processingMode: 'standard',
            })
          );
          assert.equal(single.status, 503);
          assert.equal((await single.json()).message, 'generation_unavailable');
        } finally {
          console.error = log;
          global.__rateDb = db;
        }
        assert.equal(
          (await db.select().from(userEvent).where(eq(userEvent.userId, id)))
            .length,
          0
        );
        const ledger = await db
          .select()
          .from(credit)
          .where(eq(credit.userId, id));
        assert.equal(ledger.length, 1);
        assert.equal(ledger[0].remainingCredits, 500);
      }
    );
    await check(
      'single generation uses the same limit and wait contract',
      async () => {
        global.__rateUser = { id: paid };
        const response = await generate(
          req({
            tool: 'ghost',
            inputKey: inputKeyPrefix(paid) + 'aaaa.jpg',
            settings: toolConfigs.ghost.defaults,
            processingMode: 'standard',
          })
        );
        assert.equal(response.status, 429);
        const body = await response.json();
        assert.equal(body.data.limit, 200);
        assert.equal(body.data.requested, 1);
      }
    );
    await check(
      'expired or reused reservation is not reported as rate limiting',
      async () => {
        const id = await account();
        global.__rateUser = { id };
        const response = await generate(
          req({
            tool: 'ghost',
            inputKey: inputKeyPrefix(id) + 'aaaa.jpg',
            settings: toolConfigs.ghost.defaults,
            processingMode: 'standard',
            reservationId: randomUUID(),
          })
        );
        assert.equal((await response.json()).message, 'reservation_expired');
        assert.equal(
          (await db.select().from(userEvent).where(eq(userEvent.userId, id)))
            .length,
          0
        );
        const [slot] = await reserveApparel(id, 1);
        assert.equal(await claimApparel(id, slot), true);
        assert.equal(await claimApparel(id, slot), false);
      }
    );
    await check('auth and request validation still apply', async () => {
      global.__rateUser = null;
      assert.equal(
        (await (await batch(req({ count: 1 }))).json()).message,
        'auth_required'
      );
      global.__rateUser = { id: paid };
      for (const count of [0, 11, 1.2, '10'])
        assert.equal(
          (await (await batch(req({ count }))).json()).message,
          'bad_request'
        );
    });
    await check(
      'batch admission requires the full server-priced credit balance',
      async () => {
        const id = await account({});
        global.__rateUser = { id };
        await db
          .update(credit)
          .set({ remainingCredits: 19 })
          .where(eq(credit.userId, id));
        const response = await batch(
          req({ count: 10, credits: 0, cost: 0, processingMode: 'basic' })
        );
        assert.equal((await response.json()).message, 'insufficient_credits');
        assert.equal(
          (await db.select().from(aiTask).where(eq(aiTask.userId, id))).length,
          0
        );
        assert.equal(
          (await db.select().from(userEvent).where(eq(userEvent.userId, id)))
            .length,
          0
        );
        const exact = await batch(req({ count: 9 }));
        assert.equal((await exact.json()).data.ids.length, 9);
      }
    );
    await check(
      'one remaining credit cannot start a Standard generation',
      async () => {
        const id = await account({});
        global.__rateUser = { id };
        await db
          .update(credit)
          .set({ remainingCredits: 1 })
          .where(eq(credit.userId, id));
        const response = await generate(
          req({
            tool: 'ghost',
            inputKey: inputKeyPrefix(id) + 'aaaa.jpg',
            settings: toolConfigs.ghost.defaults,
            costCredits: 0,
          })
        );
        assert.equal((await response.json()).message, 'insufficient_credits');
        assert.equal(
          (await db.select().from(aiTask).where(eq(aiTask.userId, id))).length,
          0
        );
        assert.equal(
          (await db.select().from(credit).where(eq(credit.userId, id)))[0]
            .remainingCredits,
          1
        );
      }
    );
  } finally {
    Date.now = originalNow;
    global.__rateDb = db;
  }
  console.log(
    JSON.stringify({ passed, providerCalls: 0, productionWrites: 0 })
  );
};
