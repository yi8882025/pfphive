// Controlled provider fixtures only. No live APIMart calls or production DB.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] })
);
async function main() {
  const evidenceDir =
    process.env.ADMIN_BALANCE_EVIDENCE_DIR ||
    path.join(os.tmpdir(), 'ghost-admin-balance-evidence');
  fs.mkdirSync(evidenceDir, { recursive: true });
  const dir = '.examples-cache/admin-balance';
  fs.mkdirSync(dir, { recursive: true });
  const entry = path.join(dir, 'entry.ts');
  fs.writeFileSync(
    entry,
    `export { GET } from '@/app/api/admin/apimart-balance/route';`
  );
  const mocks = {
    'server-only': 'export {};',
    '@/shared/models/user':
      'export const getUserInfo=async()=>globalThis.testUser;',
    '@/core/rbac': 'export const canAccessAdmin=async()=>globalThis.testAdmin;',
    '@/core/db':
      'export const db=()=>({select:()=>({from:()=>({where:()=>({limit:async()=>{globalThis.dbReads++;return [{value:globalThis.testKey}];}})})})});',
  };
  await esbuild.build({
    entryPoints: [entry],
    outfile: path.join(dir, 'bundle.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    tsconfig: 'tsconfig.json',
    plugins: [
      {
        name: 'fixtures',
        setup(build) {
          build.onResolve({ filter: /^(?:@\/|server-only$)/ }, (a) =>
            mocks[a.path] ? { path: a.path, namespace: 'mock' } : undefined
          );
          build.onLoad({ filter: /.*/, namespace: 'mock' }, (a) => ({
            contents: mocks[a.path],
            loader: 'js',
          }));
        },
      },
    ],
  });
  const { GET } = require(path.resolve(dir, 'bundle.cjs'));
  delete process.env.APIMART_API_KEY;
  global.testKey = 'sk-private-fixture-never-return';
  global.dbReads = 0;
  let calls = 0;
  let next = {
    success: true,
    remain_balance: '4.99',
    remain_credits: 49.9,
    used_balance: 12.3456,
  };
  let status = 200;
  global.fetch = async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.apimart.ai/v1/user/balance');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'error');
    assert.equal(
      options.headers.Authorization,
      `Bearer ${process.env.APIMART_API_KEY || global.testKey}`
    );
    return Response.json(next, { status });
  };
  const checks = [];
  async function request(expectedStatus, expectedError) {
    const response = await GET();
    assert.equal(response.status, expectedStatus);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.equal(response.headers.get('vary'), 'Cookie');
    const data = await response.json();
    for (const key of [global.testKey, process.env.APIMART_API_KEY])
      if (key) assert(!JSON.stringify(data).includes(key));
    if (expectedError) assert.equal(data.error, expectedError);
    return data;
  }
  global.testUser = null;
  await request(404, 'not_found');
  assert.equal(calls, 0);
  assert.equal(global.dbReads, 0);
  checks.push('signed-out 404 before settings/provider');
  global.testUser = { id: 'fixture-user' };
  global.testAdmin = false;
  await request(404, 'not_found');
  assert.equal(calls, 0);
  assert.equal(global.dbReads, 0);
  checks.push('non-admin 404 before settings/provider');
  global.testAdmin = true;
  let data = await request(200);
  assert.equal(data.balance.usd, 4.99);
  assert.equal(data.balance.credits, 49.9);
  assert.equal(data.balance.estimates.basic, Math.floor(4.99 / 0.0085));
  assert.equal(data.balance.estimates.standard, Math.floor(4.99 / 0.014));
  assert.equal(data.balance.cnyApprox, 4.99 * 7.1);
  assert.equal(data.balance.usedUsd, 12.3456);
  checks.push(
    'numeric/string values, dollar/credit distinction, both estimates'
  );
  next = {
    success: true,
    remain_balance: 10,
    remain_credits: 100,
    used_balance: 3,
  };
  data = await request(200);
  assert.equal(data.balance.usd, 10);
  assert.equal(calls, 2);
  assert.equal(global.dbReads, 2);
  checks.push('refresh performs new provider and fresh settings read');
  global.testKey = 'sk-updated-db-fixture';
  await request(200);
  assert.equal(global.dbReads, 3);
  process.env.APIMART_API_KEY = 'sk-env-fixture';
  await request(200);
  assert.equal(global.dbReads, 3);
  delete process.env.APIMART_API_KEY;
  await request(200);
  assert.equal(global.dbReads, 4);
  checks.push(
    'environment key takes priority without DB read; fresh DB fallback bypasses settings cache'
  );
  for (const bad of [null, undefined, '', -1, 'NaN', Infinity, false]) {
    next = {
      success: true,
      remain_balance: bad,
      remain_credits: 100,
      used_balance: 3,
    };
    await request(502, 'invalid_response');
  }
  checks.push('missing/empty/nonfinite/negative values never default to zero');
  next = {
    success: true,
    remain_balance: 0,
    remain_credits: 0,
    used_balance: 0,
  };
  data = await request(200);
  assert.equal(data.balance.estimates.basic, 0);
  checks.push('real zero is valid');
  next = { success: true, remain_balance: 10, used_balance: 3 };
  await request(502, 'invalid_response');
  next = { success: true, remain_balance: 10, remain_credits: 100 };
  await request(502, 'invalid_response');
  checks.push('missing credits/used amount rejected');
  for (const [http, error] of [
    [401, 'authentication'],
    [403, 'authentication'],
    [429, 'rate_limit'],
    [500, 'provider'],
  ]) {
    status = http;
    next = { message: global.testKey, error: { secret: global.testKey } };
    await request(502, error);
  }
  checks.push(
    'provider HTTP errors classified, malicious echoed secrets removed'
  );
  status = 200;
  next = { success: false, message: global.testKey };
  await request(502, 'provider');
  next = { remain_balance: 10, remain_credits: 100, used_balance: 3 };
  await request(502, 'invalid_response');
  checks.push('success:false and malformed body classified');
  global.testKey = '';
  await request(502, 'missing_key');
  global.testKey = 'sk-private-fixture-never-return';
  global.fetch = async () => {
    throw new Error(global.testKey);
  };
  await request(502, 'network');
  checks.push('missing setting and network failure without leaked errors');
  fs.writeFileSync(
    path.join(evidenceDir, 'api-tests.json'),
    JSON.stringify(
      {
        passed: true,
        checks,
        liveApiCalls: 0,
        spendUsd: 0,
        transport: 'controlled fetch; real route and service',
        testedAt: new Date().toISOString(),
      },
      null,
      2
    ) + '\n'
  );
  console.log('PASS ' + checks.length + ' groups');
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
