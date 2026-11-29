const assert = require('node:assert/strict');
const fs = require('node:fs');
const sharp = require('sharp');
const { unzipSync } = require('fflate');
const {
  reserveApparel,
  claimApparel,
  releaseApparel,
  renewApparel,
} = require('@/shared/services/apparel-rate');
const upload = require('@/app/api/apparel/upload/route');
const generate = require('@/app/api/apparel/generate/route');
const query = require('@/app/api/apparel/query/route');
const zip = require('@/app/api/apparel/download-zip/route');
const { getAITasks, getAITasksCount } = require('@/shared/models/ai_task');
const { getRemainingCredits } = require('@/shared/models/credit');
const { toolConfigs, processingModes } = require('@/config/apparel');
const post = (body) =>
  new Request('http://local/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const json = async (fn, body) => (await fn(post(body))).json();
exports.main = async () => {
  const client = global.__testClient;
  for (const id of [
    'batch-local-owner',
    'batch-other',
    'batch-rate',
    'batch-renew',
  ])
    await client.execute({
      sql: 'INSERT INTO user(id,name,email,email_verified) VALUES(?,?,?,1)',
      args: [id, id, id + '@example.test'],
    });
  await client.execute({
    sql: "INSERT INTO credit(id,user_id,transaction_no,transaction_type,credits,remaining_credits,status) VALUES('grant','batch-local-owner','test-grant','grant',20,20,'active')",
    args: [],
  });
  const outcomes = await Promise.allSettled([
    reserveApparel('batch-rate', 10),
    reserveApparel('batch-rate', 10),
    reserveApparel('batch-rate', 10),
  ]);
  assert.equal(outcomes.filter((x) => x.status === 'fulfilled').length, 2);
  assert.equal(
    outcomes.filter((result) => result.status === 'rejected').length,
    1
  );
  assert.equal(
    outcomes.find((result) => result.status === 'rejected').reason.message,
    'rate_limited'
  );
  const totalHeld = await client.execute({
    sql: "SELECT count(*) AS n FROM ai_task WHERE user_id='batch-rate' AND scene='rate-apparel'",
    args: [],
  });
  assert.equal(Number(totalHeld.rows[0].n), 20);
  const leases = outcomes.find((x) => x.status === 'fulfilled').value;
  assert.equal(await claimApparel('batch-rate', leases[0]), true);
  await releaseApparel('batch-rate', leases[0], true);
  assert.equal(await claimApparel('batch-rate', leases[0]), false);
  assert.equal(await claimApparel('batch-other', leases[1]), false);
  const renewalSlots = await reserveApparel('batch-renew', 3);
  const realNow = Date.now;
  const clock = realNow();
  Date.now = () => clock + 9 * 60000;
  await renewApparel('batch-renew', renewalSlots);
  Date.now = () => clock + 18 * 60000;
  assert.equal(await claimApparel('batch-renew', renewalSlots[0]), true);
  Date.now = () => clock + 20 * 60000;
  assert.equal(await claimApparel('batch-renew', renewalSlots[1]), false);
  Date.now = realNow;
  // Abandoned leases are removed before capacity is counted. Admin uses these
  // same helpers; even active reservation rows must not affect totals/pagination.
  const abandoned = await reserveApparel('batch-other', 2);
  await client.execute({
    sql: 'UPDATE ai_task SET updated_at=? WHERE id IN (?,?)',
    args: [Date.now() - 11 * 60000, ...abandoned],
  });
  await reserveApparel('batch-other', 1);
  const expired = await client.execute({
    sql: 'SELECT count(*) AS n FROM ai_task WHERE id IN (?,?)',
    args: abandoned,
  });
  assert.equal(Number(expired.rows[0].n), 0);
  assert.equal(await getAITasksCount({}), 0);
  assert.equal((await getAITasks({ getUser: true })).length, 0);
  const before = await getRemainingCredits('batch-local-owner');
  const imageCost = processingModes.standard.creditsPerImage;
  const small = await sharp({
    create: { width: 100, height: 100, channels: 3, background: 'white' },
  })
    .jpeg()
    .toBuffer();
  const garment = await sharp('public/examples/p2-input.jpg')
    .resize(1000, 1000, { fit: 'contain' })
    .jpeg()
    .toBuffer();
  const uploadPhoto = async (buffer) => {
    const form = new FormData();
    form.append('file', new File([buffer], 'test.jpg', { type: 'image/jpeg' }));
    return (
      await upload.POST(
        new Request('http://local/upload', { method: 'POST', body: form })
      )
    ).json();
  };
  const ids = await reserveApparel('batch-local-owner', 3);
  const rejected = await uploadPhoto(small);
  assert.equal(rejected.message, 'upload_small');
  assert.equal(await getRemainingCredits('batch-local-owner'), before);
  await releaseApparel('batch-local-owner', ids[2], true);
  let providerNo = 0;
  let forced = false;
  const nativeFetch = global.fetch;
  const live = process.env.LIVE_APIMART === '1';
  const liveTasks = new Set();
  const charged = new Set();
  let actualSpend = 0;
  const spendFile = '.examples-cache/batch-live-guard.json';
  if (live && fs.existsSync(spendFile))
    throw new Error(
      'Previous live run exists; inspect costs and provider tasks before rerunning'
    );

  global.fetch = async (url, options) => {
    if (String(url).startsWith('https://api.apimart.ai/')) {
      if (
        live &&
        (options?.method === 'POST'
          ? providerNo < 2
          : liveTasks.has(String(url).split('/').pop()))
      ) {
        if (options?.method === 'POST') {
          providerNo++;
          fs.writeFileSync(
            spendFile,
            JSON.stringify({
              reservedUsd: providerNo * 0.0085,
              step: 'uncertain',
            })
          );
        }
        const response = await nativeFetch(url, options);
        const data = await response.clone().json();
        if (options?.method === 'POST') {
          const id = data?.data?.[0]?.task_id || data?.data?.id;
          if (id) liveTasks.add(id);
          fs.writeFileSync(
            spendFile,
            JSON.stringify({
              reservedUsd: providerNo * 0.0085,
              taskIds: [...liveTasks],
            })
          );
        } else if (data.data?.status === 'completed') {
          const id = String(url).split('/').pop();
          if (!charged.has(id)) {
            const cost = Number(data.data.cost);
            if (data.data.cost == null || !Number.isFinite(cost))
              throw new Error('Missing live cost');
            charged.add(id);
            actualSpend += cost;
            fs.appendFileSync(
              '.examples-cache/log.jsonl',
              JSON.stringify({
                at: new Date().toISOString(),
                run: 'batch-acceptance',
                taskId: id,
                costUsd: cost,
              }) + '\n'
            );
          }
        }
        return response;
      }
      if (options?.method === 'POST')
        return Response.json({
          data: [{ task_id: `controlled-${++providerNo}` }],
        });
      if (forced)
        return Response.json({
          data: {
            status: 'failed',
            error: { message: 'Controlled provider failure' },
          },
        });
      return Response.json({
        data: {
          status: 'completed',
          cost: 0,
          result: {
            images: [
              { url: ['data:image/jpeg;base64,' + garment.toString('base64')] },
            ],
          },
        },
      });
    }
    return nativeFetch(url, options);
  };
  const successes = [];
  for (let i = 0; i < 2; i++) {
    const photo = await uploadPhoto(garment);
    assert.equal(photo.code, 0);
    const task = await json(generate.POST, {
      tool: 'ghost',
      inputKey: photo.data.key,
      settings: toolConfigs.ghost.defaults,
      reservationId: ids[i],
    });
    assert.equal(task.code, 0);
    let state;
    const started = Date.now();
    do {
      state = await json(query.POST, { id: task.data.id });
      if (state.data?.status === 'success' || state.data?.status === 'failed')
        break;
      await new Promise((r) => setTimeout(r, 2500));
    } while (Date.now() - started < 10 * 60 * 1000);
    assert.equal(state.data.status, 'success');
    assert(!JSON.stringify(state).includes('api.apimart'));
    successes.push(task.data.id);
  }
  assert.equal(
    await getRemainingCredits('batch-local-owner'),
    before - 2 * imageCost
  );
  const extra = await uploadPhoto(garment);
  const failed = await json(generate.POST, {
    tool: 'ghost',
    inputKey: extra.data.key,
    settings: toolConfigs.ghost.defaults,
  });
  assert.equal(failed.code, 0);
  assert.equal(
    await getRemainingCredits('batch-local-owner'),
    before - 3 * imageCost
  );
  forced = true;
  const failedState = await json(query.POST, { id: failed.data.id });
  assert.equal(failedState.data.status, 'failed');
  assert.equal(
    await getRemainingCredits('batch-local-owner'),
    before - 2 * imageCost
  );
  await json(query.POST, { id: failed.data.id });
  assert.equal(
    await getRemainingCredits('batch-local-owner'),
    before - 2 * imageCost
  );
  forced = false;
  const single = await json(generate.POST, {
    tool: 'ghost',
    inputKey: extra.data.key,
    settings: toolConfigs.ghost.defaults,
  });
  assert.equal(single.code, 0);
  assert.equal(
    await getRemainingCredits('batch-local-owner'),
    before - 3 * imageCost
  );
  const singleResult = await json(query.POST, { id: single.data.id });
  assert.equal(singleResult.data.status, 'success');
  await client.execute({
    sql: "INSERT INTO credit(id,user_id,transaction_no,transaction_type,credits,remaining_credits,status) VALUES('rate-grant','batch-rate','rate-grant','grant',10,10,'active')",
    args: [],
  });
  global.__testUser = { id: 'batch-rate' };
  const providerBefore = providerNo;
  const blocked = await json(generate.POST, {
    tool: 'ghost',
    inputKey:
      'apparel/batch-rate/input/00000000-0000-4000-a000-000000000000.jpg',
    settings: toolConfigs.ghost.defaults,
  });
  assert.equal(blocked.message, 'rate_limited');
  assert.equal(providerNo, providerBefore);
  assert.equal(await getRemainingCredits('batch-rate'), 10);
  global.__testUser = { id: 'batch-local-owner' };
  // Clean ZIP downloads require a settled credit-pack purchase.
  await client.execute({
    sql: `INSERT INTO "order"(id,order_no,user_id,user_email,status,amount,currency,product_id,payment_type,payment_provider,checkout_info,paid_at) VALUES('batch-paid','batch-paid','batch-local-owner','owner@example.test','paid',1499,'usd','credits-300','one-time','stripe','{}',?)`,
    args: [Date.now()],
  });
  for (const [key] of global.__objects)
    if (key.includes('/output/'))
      global.__objects.set(key, Buffer.alloc(2 * 1024 * 1024, 17));
  const owned = await zip.GET(
    new Request('http://local/zip?ids=' + successes.join(','))
  );
  assert.equal(owned.status, 200);
  const archive = unzipSync(new Uint8Array(await owned.arrayBuffer()));
  assert.equal(Object.keys(archive).length, 2);
  assert.equal(Object.values(archive)[0].length, 2 * 1024 * 1024);
  const cancellable = await zip.GET(
    new Request('http://local/zip?ids=' + successes.join(','))
  );
  const reader = cancellable.body.getReader();
  await reader.read();
  await reader.cancel();
  global.__testUser = { id: 'batch-other' };
  const reads = global.__reads;
  const forbidden = await zip.GET(
    new Request('http://local/zip?ids=' + successes[0])
  );
  assert.equal(forbidden.status, 404);
  assert.equal(global.__reads, reads);
  global.__testUser = { id: 'batch-local-owner' };
  await client.execute({
    sql: 'UPDATE ai_task SET user_id=? WHERE id=?',
    args: ['batch-other', successes[1]],
  });
  const mixed = await zip.GET(
    new Request('http://local/zip?ids=' + successes.join(','))
  );
  assert.equal(mixed.status, 404);
  assert.equal(global.__reads, reads);
  assert.equal(await getAITasksCount({}), 4);
  assert(
    (await getAITasks({ getUser: true })).every(
      (task) => task.scene !== 'rate-apparel'
    )
  );
  let lastCreditRace = null;
  if (!live) {
    // Both requests hold valid slots, but the account can afford only one image.
    // Use the actual route, createAITask transaction and ledger with separate DB connections.
    const raceSlots = await reserveApparel('batch-local-owner', 2);
    await client.execute({
      sql: "UPDATE credit SET remaining_credits=? WHERE id='grant'",
      args: [imageCost],
    });
    const callsBefore = providerNo;
    const race = await Promise.all(
      raceSlots.map((reservationId) =>
        json(generate.POST, {
          tool: 'ghost',
          inputKey: extra.data.key,
          settings: toolConfigs.ghost.defaults,
          reservationId,
          costCredits: 0,
          credits: 999999,
        })
      )
    );
    assert.equal(race.filter((result) => result.code === 0).length, 1);
    assert.equal(providerNo - callsBefore, 1);
    assert.equal(await getRemainingCredits('batch-local-owner'), 0);
    const rows = await client.execute(
      "SELECT remaining_credits FROM credit WHERE id='grant'"
    );
    assert.equal(Number(rows.rows[0].remaining_credits), 0);
    const again = await json(generate.POST, {
      tool: 'ghost',
      inputKey: extra.data.key,
      settings: toolConfigs.ghost.defaults,
    });
    assert.equal(again.message, 'insufficient_credits');
    assert.equal(providerNo - callsBefore, 1);
    lastCreditRace = {
      requests: 2,
      successful: 1,
      providerCalls: 1,
      remainingCredits: 0,
      subsequentRequest: again.message,
    };
  }
  const report = {
    passed: true,
    realSQLite: true,
    databaseProvider: process.env.DATABASE_PROVIDER,
    protocolUrl: process.env.APPAREL_TEST_LIBSQL_URL || 'file:isolated',
    serverVersion: process.env.APPAREL_TEST_SERVER_VERSION || 'embedded libsql',
    clientTransport: global.__testTransport,
    clientVersion: global.__testClientVersion,
    finalConcurrentReservedSlots: Number(totalHeld.rows[0].n),
    rejectionCauseAsserted: 'rate_limited',
    fulfilledBatches: outcomes.filter((result) => result.status === 'fulfilled')
      .length,
    rejectedBatches: outcomes.filter((result) => result.status === 'rejected')
      .length,
    adminFiltering: {
      generatedTasks: 4,
      internalReservationTasksVisible: 0,
      expiredAbandonedRowsRemaining: 0,
    },
    concurrentReservations: outcomes.map((result, index) => ({
      request: index + 1,
      status: result.status,
      slots: result.status === 'fulfilled' ? result.value.length : 0,
      error: result.status === 'rejected' ? String(result.reason) : null,
    })),
    singleGeneration: {
      success: singleResult.data.status,
      creditsConsumed: imageCost,
      queryPassed: true,
    },
    quotaExhaustedSingle: {
      error: blocked.message,
      creditsConsumed: 0,
      providerCalled: false,
    },
    realCreditLedger: true,
    lastCreditRace,
    provider: live
      ? 'real APIMart for 2 successes; controlled provider failure for refund'
      : 'controlled mock',
    storage: 'controlled memory; private R2 not verified',
    tests: [
      '3 concurrent 10-slot requests admit exactly 2',
      'expired abandoned reservations deleted; active/internal reservations absent from admin list/count',
      'claimed leases cannot be client-deleted/reclaimed',
      'other owner cannot claim lease',
      'small upload rejected without charge',
      'two tasks each charge the configured Standard image cost',
      'single generate/createAITask/query succeeds; exhausted-quota single does not charge or call provider',
      'provider failure refunds exactly once',
      'ZIP streams 2 x 2MB owned files and cancels cleanly',
      'live queued reservations renew across 10min; abandoned reservations expire',
      'foreign and mixed-owner ZIP return 404 before any storage reads',
    ],
    apiSpendUsd: actualSpend,
  };
  fs.writeFileSync(
    live
      ? 'docs/evidence/batch-mode/live-integration.json'
      : process.env.APPAREL_TEST_LIBSQL_URL
        ? 'docs/evidence/batch-mode/libsql-integration.json'
        : 'docs/evidence/batch-mode/integration.json',
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));
  global.fetch = nativeFetch;
};
