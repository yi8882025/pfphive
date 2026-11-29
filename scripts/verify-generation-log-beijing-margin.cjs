// Local controlled fixtures only; no APIMart, email or customer-storage requests.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] })
);
async function main() {
  const out =
    process.env.GENERATION_LOG_EVIDENCE_DIR ||
    path.join(os.tmpdir(), 'ghost-log-beijing-margin');
  assert(!path.resolve(out).startsWith(path.resolve('docs/evidence')));
  fs.mkdirSync(out, { recursive: true });
  execFileSync(process.execPath, ['scripts/verify-generation-log.cjs'], {
    env: {
      ...process.env,
      DATABASE_PROVIDER: 'sqlite',
      GENERATION_LOG_EVIDENCE_DIR: out,
    },
    stdio: 'inherit',
  });
  const cache = '.examples-cache/log-beijing-margin';
  fs.mkdirSync(cache, { recursive: true });
  const entry = path.join(cache, 'entry.tsx');
  fs.writeFileSync(
    entry,
    `export {createClient} from '@libsql/client';export {drizzle} from 'drizzle-orm/libsql';export {generationLogWindow,generationLogDate,generationLogTime,generationLogMargin} from '@/shared/lib/generation-log-metrics';export {getGenerationLog} from '@/shared/models/generation-log';export {GenerationLogView} from '@/shared/blocks/dashboard/generation-log';export {renderToStaticMarkup} from 'react-dom/server';`
  );
  await esbuild.build({
    entryPoints: [entry],
    outfile: path.join(cache, 'bundle.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    tsconfig: 'tsconfig.json',
    jsx: 'automatic',
  });
  const api = require(path.resolve(cache, 'bundle.cjs'));
  const iso = (value) => value.toISOString();
  assert.equal(
    iso(api.generationLogWindow('today', new Date('2026-10-02T15:59:59.999Z'))),
    '2026-10-01T16:00:00.000Z'
  );
  assert.equal(
    iso(api.generationLogWindow('today', new Date('2026-10-02T16:00:00.000Z'))),
    '2026-10-02T16:00:00.000Z'
  );
  assert.equal(
    iso(api.generationLogWindow('7', new Date('2026-10-02T16:00:00Z'))),
    '2026-09-26T16:00:00.000Z'
  );
  assert.equal(
    iso(api.generationLogWindow('30', new Date('2026-10-02T16:00:00Z'))),
    '2026-09-03T16:00:00.000Z'
  );
  assert.equal(
    iso(api.generationLogWindow('today', new Date('2026-12-31T16:00:00Z'))),
    '2026-12-31T16:00:00.000Z'
  );
  assert.equal(
    iso(api.generationLogDate('2027-01-01')),
    '2026-12-31T16:00:00.000Z'
  );
  assert.equal(
    iso(api.generationLogDate('2027-01-01', true)),
    '2027-01-01T15:59:59.999Z'
  );
  assert.equal(api.generationLogDate('2026-02-30'), undefined);
  assert.equal(
    api.generationLogTime('2026-12-31T16:00:00Z'),
    '2027-01-01 00:00:00 UTC+8'
  );
  const client = api.createClient({
    url: `file:${path.join(out, 'fixture.sqlite')}`,
  });
  const db = api.drizzle({ client });
  for (const [id, amount] of [
    ['success-basic', 1],
    ['success-standard', 2],
    ['success-unknown', 1],
  ]) {
    await client.execute({
      sql: "insert into credit(id,user_id,transaction_no,transaction_type,transaction_scene,credits,remaining_credits,status) values(?,?,?,'consume','apparel',?,0,'active')",
      args: [`charge-${id}`, 'fixture-owner', `charge-${id}`, -amount],
    });
    await client.execute({
      sql: 'update ai_task set credit_id=? where id=?',
      args: [`charge-${id}`, id],
    });
  }
  let data = await api.getGenerationLog({}, db);
  const get = (id) => data.rows.find((row) => row.id === id);
  const close = (actual, expected) =>
    assert(Math.abs(actual - expected) < 1e-10);
  close(get('success-basic').marginUsd, 0.1915);
  close(get('success-standard').marginUsd, 0.386);
  assert.equal(Number(get('failed-refunded').netCostCredits), 0);
  close(get('failed-refunded').marginUsd, -0.014);
  assert.equal(Number(get('failed-unrefunded').netCostCredits), 1);
  close(get('failed-unrefunded').marginUsd, 0.197);
  assert.equal(get('success-unknown').marginUsd, null);
  // A status alone cannot establish either a refund or charge; missing/mismatched ledger is unknown.
  await client.execute(
    "update ai_task set credit_id=null where id='success-basic'"
  );
  assert.equal(
    (await api.getGenerationLog({}, db)).rows.find(
      (row) => row.id === 'success-basic'
    ).marginUsd,
    null
  );
  await client.execute(
    "update ai_task set credit_id='charge-success-basic' where id='success-basic'"
  );
  await client
    .execute(
      "update credit set user_id='ledger-other-user' where id='charge-success-basic'"
    )
    .catch(async () => {
      await client.execute(
        "insert into user(id,name,email,email_verified) values('ledger-other-user','Other','other@example.test',1)"
      );
      await client.execute(
        "update credit set user_id='ledger-other-user' where id='charge-success-basic'"
      );
    });
  assert.equal(
    (await api.getGenerationLog({}, db)).rows.find(
      (row) => row.id === 'success-basic'
    ).marginUsd,
    null
  );
  await client.execute(
    "update credit set status='deleted' where id='charge-success-basic'"
  );
  const wrongOwnerDeleted = (await api.getGenerationLog({}, db)).rows.find(
    (row) => row.id === 'success-basic'
  );
  assert.equal(Boolean(wrongOwnerDeleted.refunded), false);
  assert.equal(wrongOwnerDeleted.marginUsd, null);
  await client.execute(
    "update credit set status='active' where id='charge-success-basic'"
  );
  await client.execute(
    "update credit set user_id='fixture-owner' where id='charge-success-basic'"
  );
  await client.execute(
    "update credit set credits=0 where id='charge-success-basic'"
  );
  assert.equal(
    (await api.getGenerationLog({}, db)).rows.find(
      (row) => row.id === 'success-basic'
    ).marginUsd,
    null
  );
  await client.execute(
    "update credit set credits=-1 where id='charge-success-basic'"
  );
  // Query actual SQL boundaries around the Beijing day, including the last millisecond.
  const boundaryTimes = [
    '2026-12-31T15:59:59.999Z',
    '2026-12-31T16:00:00.000Z',
    '2027-01-01T15:59:59.999Z',
    '2027-01-01T16:00:00.000Z',
  ];
  for (let i = 0; i < boundaryTimes.length; i++)
    await client.execute({
      sql: "insert into ai_task(id,user_id,media_type,provider,model,prompt,status,scene,created_at,updated_at) values(?,'fixture-owner','image','apimart','fixture','','success','apparel-ghost',?,?)",
      args: [
        `boundary-${i}`,
        Date.parse(boundaryTimes[i]),
        Date.parse(boundaryTimes[i]),
      ],
    });
  const day = await api.getGenerationLog(
    { from: '2027-01-01', to: '2027-01-01' },
    db,
    new Date('2027-01-01T12:00:00Z')
  );
  assert.deepEqual(day.rows.map((row) => row.id).sort(), [
    'boundary-1',
    'boundary-2',
  ]);
  const today = await api.getGenerationLog(
    { period: 'today' },
    db,
    new Date('2027-01-01T12:00:00Z')
  );
  // The whole selected Beijing day ends at 23:59:59.999, excluding tomorrow.
  assert.equal(today.summary.total, 2);
  await client.execute("delete from ai_task where id like 'boundary-%'");
  data = await api.getGenerationLog({}, db);
  const React = require('react');
  for (const locale of ['en', 'zh']) {
    const messages = JSON.parse(
      fs.readFileSync(
        `src/config/locale/messages/${locale}/admin/generation-log.json`,
        'utf8'
      )
    );
    const t = (key, values = {}) =>
      Object.entries(values).reduce(
        (text, [name, value]) => text.replace(`{${name}}`, String(value)),
        key.split('.').reduce((text, key) => text[key], messages)
      );
    const html = api.renderToStaticMarkup(
      React.createElement(api.GenerationLogView, { data, filters: {}, t })
    );
    assert(html.includes('UTC+8'));
    assert(html.includes('0.20'));
    assert(html.includes('$-0.0140'));
    assert(!/<img|<video|private\.example/.test(html));
    fs.writeFileSync(path.join(out, `margin-fixture-${locale}.html`), html);
  }
  fs.writeFileSync(
    path.join(out, 'beijing-margin-checks.json'),
    JSON.stringify(
      {
        apimartCostUsd: 0,
        beijingMidnight: true,
        monthYearBoundaries: true,
        fromToInclusive: true,
        invalidDateIgnored: true,
        sqlDateFilter: true,
        successMargins: [0.1915, 0.386],
        refundedMargin: -0.014,
        unrefundedMargin: 0.197,
        unknownCostMargin: null,
        missingOrWrongOwnerLedgerUnknown: true,
        zeroConsumeLedgerUnknown: true,
        wrongOwnerDeletedLedgerNotRefunded: true,
        privacyUnchanged: true,
      },
      null,
      2
    )
  );
  client.close();
  console.log(
    'Beijing time and ledger-based margin fixtures passed; APIMart spend $0.'
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
