// Controlled configuration fixtures only; no production DB or provider calls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] })
);
async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghost-trial-test-'));
  fs.symlinkSync(
    path.resolve('node_modules'),
    path.join(dir, 'node_modules'),
    'dir'
  );
  await esbuild.build({
    entryPoints: ['src/app/api/trial-credits/route.ts'],
    outfile: path.join(dir, 'route.cjs'),
    bundle: true,
    platform: 'node',
    packages: 'external',
    tsconfig: 'tsconfig.json',
    plugins: [
      {
        name: 'fixtures',
        setup(build) {
          build.onResolve({ filter: /^@\/core\/db$/ }, () => ({
            path: 'db',
            namespace: 'mock',
          }));
          build.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({
            contents:
              'export const db=()=>({select:()=>({from:()=>({where:async()=>{if(globalThis.fixtureError)throw Error("secret");return globalThis.fixtureRows;}})})});',
          }));
        },
      },
    ],
  });
  const { GET } = require(path.join(dir, 'route.cjs'));
  delete process.env.INITIAL_CREDITS_ENABLED;
  delete process.env.INITIAL_CREDITS_AMOUNT;
  const checks = [];
  async function request(amount, enabled = 'true') {
    global.fixtureRows = [
      { name: 'initial_credits_enabled', value: enabled },
      { name: 'initial_credits_amount', value: amount },
    ];
    const response = await GET();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const data = await response.json();
    assert.deepEqual(Object.keys(data), ['credits']);
    return data.credits;
  }
  assert.equal(await request('3'), 3);
  assert.equal(await request('5'), 5);
  checks.push('fresh configuration changes 3 → 5 without settings cache');
  assert.equal(await request('5', 'false'), 0);
  assert.equal(await request('-5'), 0);
  assert.equal(await request('bad'), 0);
  checks.push('disabled/negative/invalid settings do not advertise credits');
  process.env.INITIAL_CREDITS_ENABLED = 'true';
  process.env.INITIAL_CREDITS_AMOUNT = '7';
  assert.equal(await request('5'), 7);
  delete process.env.INITIAL_CREDITS_ENABLED;
  delete process.env.INITIAL_CREDITS_AMOUNT;
  checks.push('environment precedence matches granting configuration');
  global.fixtureError = true;
  const unavailable = await GET();
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), {
    error: 'Trial settings unavailable',
  });
  checks.push(
    'configuration failure returns 503 without secrets or false zero'
  );
  for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
    const base = `src/config/locale/messages/${locale}`;
    const index = JSON.parse(fs.readFileSync(`${base}/pages/index.json`));
    const pricing = JSON.parse(fs.readFileSync(`${base}/pages/pricing.json`));
    const apparel = JSON.parse(fs.readFileSync(`${base}/apparel.json`));
    assert(index.pricing.items[1].includes('{trial}'));
    assert(pricing.trial.paragraphs[0].includes('{trial}'));
    assert(apparel.tool.trial_note.includes('{trial}'));
    assert(!JSON.stringify(index.faq).includes('{trial}'));
    assert(
      JSON.parse(fs.readFileSync(`${base}/settings/credits.json`)).fields
        .trial_description
    );
  }
  checks.push(
    'six locales have dynamic placeholders, numberless fallback, translated credit record label; FAQ schema has no placeholder'
  );
  await esbuild.build({
    entryPoints: ['src/shared/lib/credit-description.ts'],
    outfile: path.join(dir, 'description.cjs'),
    bundle: true,
    platform: 'node',
  });
  const { creditDescription } = require(path.join(dir, 'description.cjs'));
  for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
    const label = JSON.parse(
      fs.readFileSync(
        `src/config/locale/messages/${locale}/settings/credits.json`
      )
    ).fields.trial_description;
    assert.equal(
      creditDescription(
        { transactionScene: 'trial', description: '验证邮箱后 免费试用三次' },
        label
      ),
      label
    );
    assert.equal(
      creditDescription(
        { transactionScene: 'payment', description: 'Original purchase' },
        label
      ),
      'Original purchase'
    );
  }
  checks.push(
    'legacy trial description localized in all six languages; payment descriptions unchanged'
  );
  console.log(JSON.stringify({ passed: true, checks, apiCostUsd: 0 }, null, 2));
  fs.rmSync(dir, { recursive: true, force: true });
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
