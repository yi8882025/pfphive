// Controlled APIMart and mail responses only; real local libsql uniqueness.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { createClient } = require('@libsql/client');
const { drizzle } = require('drizzle-orm/libsql');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] })
);

async function main() {
  const evidence = path.resolve(
    process.env.BALANCE_ALERT_EVIDENCE_DIR ||
      path.join(os.tmpdir(), 'ghost-balance-alert-evidence')
  );
  const repo = process.cwd();
  assert(
    !evidence.startsWith(repo + path.sep),
    'Evidence must be outside the repository'
  );
  fs.mkdirSync(evidence, { recursive: true });
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'balance-alert-test-'));
  fs.symlinkSync(
    path.join(repo, 'node_modules'),
    path.join(temp, 'node_modules')
  );
  const file = path.join(temp, 'fixture.db');
  const clients = [
    createClient({ url: 'file:' + file }),
    createClient({ url: 'file:' + file }),
  ];
  global.testDbs = clients.map((client) => drizzle(client));
  await clients[0].execute(
    'CREATE TABLE config (name TEXT UNIQUE NOT NULL, value TEXT)'
  );
  const entry = path.join(temp, 'entry.ts');
  fs.writeFileSync(
    entry,
    `export { GET } from '${repo}/src/app/api/cron/apimart-balance/route'; export { sendDailyBalanceAlert } from '${repo}/src/shared/services/balance-alert'; export { readApimartApiKey } from '${repo}/src/shared/services/apimart-balance';`
  );
  const bundles = [];
  for (let index = 0; index < 2; index++) {
    const mocks = {
      'server-only': 'export {};',
      '@/core/db': `export const db=()=>globalThis.testDbs[${index}];`,
      '@/shared/services/email':
        'export const getEmailServiceWithConfigs=()=>({sendEmail:async(message)=>{globalThis.testMessages.push(message); return {success:globalThis.mailSuccess,provider:"fixture"};}});',
    };
    const outfile = path.join(temp, `bundle-${index}.cjs`);
    await esbuild.build({
      entryPoints: [entry],
      outfile,
      bundle: true,
      platform: 'node',
      format: 'cjs',
      packages: 'external',
      nodePaths: [path.join(repo, 'node_modules')],
      tsconfig: 'tsconfig.json',
      plugins: [
        {
          name: 'controlled-services',
          setup(build) {
            build.onResolve({ filter: /^(?:@\/|server-only$)/ }, (a) =>
              mocks[a.path] ? { path: a.path, namespace: 'fixture' } : undefined
            );
            build.onLoad({ filter: /.*/, namespace: 'fixture' }, (a) => ({
              contents: mocks[a.path],
              loader: 'js',
            }));
          },
        },
      ],
    });
    // Bundles outside the repo still resolve the existing project's libraries.
    module.paths.push(path.join(repo, 'node_modules'));
    bundles.push(require(outfile));
  }
  const checks = [];
  global.testMessages = [];
  global.mailSuccess = true;
  delete process.env.APIMART_API_KEY;
  for (const name of [
    'APIMART_BALANCE_ALERT_THRESHOLD',
    'APIMART_BALANCE_ALERT_EMAIL',
    'RESEND_API_KEY',
    'RESEND_SENDER_EMAIL',
  ])
    delete process.env[name];
  process.env.CRON_SECRET = 'controlled-cron-secret';
  let calls = 0;
  let body = {
    success: true,
    remain_balance: 10,
    remain_credits: 100,
    used_balance: 3,
  };
  let http = 200;
  let networkFailure = false;
  const seenKeys = [];
  global.fetch = async (url, options) => {
    assert.equal(url, 'https://api.apimart.ai/v1/user/balance');
    assert.equal(options.cache, 'no-store');
    seenKeys.push(options.headers.Authorization);
    calls++;
    if (networkFailure) throw new Error('DO NOT LEAK fixture-key');
    return Response.json(body, { status: http });
  };
  const set = async (name, value) =>
    clients[0].execute({
      sql: 'INSERT INTO config(name,value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value',
      args: [name, value],
    });
  const reset = async () => {
    await clients[0].execute(
      "DELETE FROM config WHERE name LIKE 'apimart_balance_alert_claim:%'"
    );
    global.testMessages.length = 0;
    global.mailSuccess = true;
    http = 200;
    networkFailure = false;
  };
  const now = new Date('2026-10-03T01:00:00Z');
  const run = () => bundles[0].sendDailyBalanceAlert(now);
  const req = (authorization) =>
    new Request('http://local.test/api/cron/apimart-balance', {
      headers: authorization ? { Authorization: authorization } : {},
    });
  for (const auth of [undefined, 'Bearer wrong'])
    assert.equal((await bundles[0].GET(req(auth))).status, 401);
  delete process.env.CRON_SECRET;
  assert.equal((await bundles[0].GET(req('Bearer undefined'))).status, 401);
  process.env.CRON_SECRET = 'controlled-cron-secret';
  assert.equal(calls, 0);
  checks.push(
    'missing/wrong/unconfigured CRON_SECRET returns 401 before DB/provider/mail'
  );
  assert.equal((await run()).status, 'disabled');
  assert.equal(calls, 0);
  await set('apimart_balance_alert_email', 'owner@example.test');
  await set('apimart_api_key', 'db-key-1');
  assert.equal((await run()).status, 'healthy');
  assert.equal(global.testMessages.length, 0);
  body.remain_balance = 5;
  assert.equal((await run()).status, 'healthy');
  checks.push(
    'empty recipient disabled; missing threshold defaults to $5; high/equal balance does not send'
  );
  body.remain_balance = 4.99;
  assert.equal((await run()).kind, 'low_balance');
  assert.equal(global.testMessages.length, 1);
  const mail = global.testMessages[0];
  assert.match(mail.text, /\$4\.9900/);
  assert.match(mail.text, /35\.43/);
  assert.match(mail.text, /基础 587 张，标准 356 张/);
  assert.match(mail.text, /https:\/\/apimart.ai/);
  assert.equal(mail.to, 'owner@example.test');
  assert.equal((await run()).status, 'already_notified');
  assert.equal(
    (await bundles[1].sendDailyBalanceAlert(now)).status,
    'already_notified'
  );
  assert.equal(global.testMessages.length, 1);
  checks.push(
    'low balance sends scalar USD/CNY/basic/standard estimates; repeat and separate module/DB connection do not resend'
  );
  clients[1].close();
  clients[1] = createClient({ url: 'file:' + file });
  global.testDbs[1] = drizzle(clients[1]);
  assert.equal(
    (await bundles[1].sendDailyBalanceAlert(now)).status,
    'already_notified'
  );
  assert.equal(global.testMessages.length, 1);
  checks.push(
    'persistent claim survives closing and recreating a DB connection'
  );
  await set('apimart_api_key', 'db-key-2');
  assert.equal(await bundles[0].readApimartApiKey(), 'db-key-2');
  process.env.APIMART_API_KEY = 'env-key';
  assert.equal(await bundles[0].readApimartApiKey(), 'env-key');
  delete process.env.APIMART_API_KEY;
  assert.equal(await bundles[0].readApimartApiKey(), 'db-key-2');
  checks.push('environment key priority and uncached latest database fallback');
  await reset();
  http = 401;
  body = { secret: 'DO NOT LEAK db-key-2' };
  assert.equal((await run()).kind, 'query_failed');
  assert.match(global.testMessages[0].subject, /无法查询/);
  assert.match(global.testMessages[0].text, /余额未知/);
  assert(!global.testMessages[0].text.includes('DO NOT LEAK'));
  http = 200;
  body = {
    success: true,
    remain_balance: 1,
    remain_credits: 10,
    used_balance: 3,
  };
  assert.equal((await run()).status, 'already_notified');
  assert.equal(global.testMessages.length, 1);
  checks.push(
    'query failure sends unknown balance with safe reason; failure and low balance share one daily quota'
  );
  await reset();
  networkFailure = true;
  assert.equal((await run()).kind, 'query_failed');
  assert.match(global.testMessages[0].text, /网络/);
  await reset();
  body = {
    success: true,
    remain_balance: null,
    remain_credits: 10,
    used_balance: 3,
  };
  assert.equal((await run()).kind, 'query_failed');
  assert.match(global.testMessages[0].text, /数据无效/);
  checks.push(
    'network/malformed provider data are query failures, never false zero balances'
  );
  await reset();
  body = {
    success: true,
    remain_balance: 1,
    remain_credits: 10,
    used_balance: 3,
  };
  const concurrent = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      bundles[i % 2].sendDailyBalanceAlert(now)
    )
  );
  assert.equal(concurrent.filter((v) => v.status === 'sent').length, 1);
  assert.equal(global.testMessages.length, 1);
  const claims = await clients[0].execute(
    "SELECT count(*) AS n FROM config WHERE name LIKE 'apimart_balance_alert_claim:%'"
  );
  assert.equal(claims.rows[0].n, 1);
  checks.push(
    '12 concurrent requests through 2 independent bundles and local libsql connections atomically send once'
  );
  await reset();
  const before = new Date('2026-10-03T15:59:59Z');
  const after = new Date('2026-10-03T16:00:00Z');
  assert.equal((await bundles[0].sendDailyBalanceAlert(before)).status, 'sent');
  assert.equal((await bundles[1].sendDailyBalanceAlert(after)).status, 'sent');
  assert.equal(global.testMessages.length, 2);
  checks.push('new Beijing date at UTC 16:00 receives a new daily quota');
  await reset();
  global.mailSuccess = false;
  await assert.rejects(run(), /email_failed/);
  global.mailSuccess = true;
  assert.equal((await run()).status, 'already_notified');
  assert.equal(global.testMessages.length, 1);
  checks.push(
    'failed/ambiguous mail attempt remains claimed, preventing same-day resend'
  );
  await reset();
  const response = await bundles[0].GET(req('Bearer controlled-cron-secret'));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.equal((await response.json()).status, 'sent');
  await set('apimart_balance_alert_threshold', 'not-number');
  const invalid = await bundles[0].GET(req('Bearer controlled-cron-secret'));
  assert.equal(invalid.status, 503);
  assert.deepEqual(await invalid.json(), { error: 'balance_alert_failed' });
  checks.push(
    'real Cron route succeeds with no-store; invalid configuration returns sanitized 503'
  );
  await set('apimart_balance_alert_threshold', '5');
  await reset();
  const actualDb = global.testDbs[0];
  global.testDbs[0] = {
    select: actualDb.select.bind(actualDb),
    insert: () => {
      throw new Error('disk unavailable: private details');
    },
  };
  const brokenDb = await bundles[0].GET(req('Bearer controlled-cron-secret'));
  assert.equal(brokenDb.status, 503);
  assert.deepEqual(await brokenDb.json(), { error: 'balance_alert_failed' });
  assert.equal(global.testMessages.length, 0);
  global.testDbs[0] = actualDb;
  checks.push(
    'non-uniqueness database failures stop delivery and return sanitized 503'
  );
  clients.forEach((client) => client.close());
  fs.writeFileSync(
    path.join(evidence, 'tests.json'),
    JSON.stringify(
      {
        passed: true,
        checks,
        liveApiCalls: 0,
        realEmails: 0,
        apimartSpendUsd: 0,
        transport:
          'controlled fetch/mail; real SQLite/libsql atomic unique inserts',
        testedAt: new Date().toISOString(),
      },
      null,
      2
    ) + '\n'
  );
  console.log(
    `PASS ${checks.length} groups; actual APIMart spend $0; real emails 0`
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
