// Controlled local SQLite fixtures only. No provider, email or customer storage calls.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] })
);
async function main() {
  const out =
    process.env.GENERATION_LOG_EVIDENCE_DIR ||
    path.join(os.tmpdir(), 'ghost-generation-log-evidence');
  assert(!path.resolve(out).startsWith(path.resolve('docs/evidence')));
  fs.mkdirSync(out, { recursive: true });
  const cache = path.join('.examples-cache', 'generation-log');
  fs.mkdirSync(cache, { recursive: true });
  const entry = path.join(cache, 'entry.tsx');
  fs.writeFileSync(
    entry,
    `import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { renderToStaticMarkup } from 'react-dom/server';
import { aiTask, credit, user } from '@/config/db/schema';
import { getGenerationLog } from '@/shared/models/generation-log';
import { GenerationLogView } from '@/shared/blocks/dashboard/generation-log';
import { apparelScene, inputKeyPrefix } from '@/shared/services/apparel';
import { actualProviderCost, classifyApparelFailure } from '@/shared/lib/apparel-failure';
export {createClient,drizzle,renderToStaticMarkup,aiTask,credit,user,getGenerationLog,GenerationLogView,apparelScene,inputKeyPrefix,actualProviderCost,classifyApparelFailure};`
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
  const databasePath = path.join(out, 'fixture.sqlite');
  if (fs.existsSync(databasePath)) fs.unlinkSync(databasePath);
  const client = api.createClient({ url: `file:${databasePath}` });
  const db = api.drizzle({ client });
  for (const file of ['0000_init.sql', '0001_watery_pyro.sql'])
    await client.executeMultiple(
      fs.readFileSync(path.join('src/config/db/migrations', file), 'utf8')
    );
  const now = new Date();
  await db.insert(api.user).values({
    id: 'fixture-owner',
    name: 'Fixture Owner',
    email: 'owner@example.test',
    emailVerified: true,
  });
  const rows = [
    {
      id: 'success-basic',
      status: 'success',
      processingMode: 'basic',
      apiCostMicros: 8500,
      apiCostActual: true,
      costCredits: 1,
    },
    {
      id: 'success-standard',
      status: 'success',
      processingMode: 'standard',
      apiCostMicros: 14000,
      apiCostActual: true,
      costCredits: 2,
    },
    {
      id: 'success-unknown',
      status: 'success',
      processingMode: 'basic',
      apiCostMicros: 8500,
      apiCostActual: false,
      costCredits: 1,
    },
    {
      id: 'failed-refunded',
      status: 'failed',
      processingMode: 'standard',
      apiCostMicros: 14000,
      apiCostActual: true,
      costCredits: 2,
      failureReason: 'moderation',
      creditId: 'refund-credit',
    },
    {
      id: 'failed-unrefunded',
      status: 'failed',
      processingMode: 'basic',
      apiCostMicros: 3000,
      apiCostActual: true,
      costCredits: 1,
      failureReason: 'timeout',
      creditId: 'active-credit',
    },
  ].map((row, index) => ({
    ...row,
    userId: 'fixture-owner',
    mediaType: 'image',
    provider: 'apimart',
    model: 'fixture-model',
    prompt: 'https://private.example.test/original.jpg',
    options: '{"outputKey":"private/result.jpg"}',
    taskResult: '{"url":"https://private.example.test/result.jpg"}',
    scene: api.apparelScene(index % 2 ? 'flatlay' : 'ghost'),
    taskId: `provider-${row.id}`,
    createdAt: new Date(now.getTime() - index * 1000),
  }));
  await db.insert(api.aiTask).values(rows);
  await db.insert(api.credit).values(
    ['refund-credit', 'active-credit'].map((id, index) => ({
      id,
      userId: 'fixture-owner',
      userEmail: 'owner@example.test',
      transactionNo: id,
      transactionType: 'consume',
      scene: 'apparel',
      credits: index ? -1 : -2,
      remainingCredits: 0,
      status: index ? 'active' : 'deleted',
    }))
  );
  await db.insert(api.aiTask).values({
    id: 'reservation',
    userId: 'fixture-owner',
    mediaType: 'image',
    provider: 'apimart',
    model: 'internal',
    prompt: '',
    status: 'pending',
    scene: 'rate-apparel',
  });
  const data = await api.getGenerationLog({ period: 'today' }, db, now);
  assert.equal(data.summary.total, 5);
  assert.equal(data.summary.succeeded, 3);
  assert.equal(data.summary.failed, 2);
  assert.equal(data.summary.missingCount, 1);
  assert.equal(data.summary.knownCount, 4);
  assert.equal(data.summary.costUsd, 0.0395);
  assert.equal(data.summary.averageUsd, 0.009875);
  assert.equal(
    data.rows.find((row) => row.id === 'success-unknown').costMicros,
    null
  );
  assert.equal(
    Boolean(data.rows.find((row) => row.id === 'failed-refunded').refunded),
    true
  );
  assert.equal(
    Boolean(data.rows.find((row) => row.id === 'failed-unrefunded').refunded),
    false
  );
  assert.equal(
    data.failures.find((row) => row.reason === 'moderation').count,
    1
  );
  assert.equal(data.failures.find((row) => row.reason === 'timeout').count, 1);
  assert(!JSON.stringify(data).includes('private.example'));
  assert(!JSON.stringify(data).includes('outputKey'));
  assert.equal(
    (
      await api.getGenerationLog(
        { status: 'failed', mode: 'standard' },
        db,
        now
      )
    ).total,
    1
  );
  assert.equal(
    (await api.getGenerationLog({ email: 'nobody@' }, db, now)).total,
    0
  );
  assert.equal(
    (await api.getGenerationLog({ tool: 'flatlay' }, db, now)).total,
    2
  );
  assert.equal(
    (
      await api.getGenerationLog(
        { from: '2000-01-01', to: '2000-01-01' },
        db,
        now
      )
    ).total,
    0
  );
  for (const value of [null, undefined, '', ' ', -1, NaN, {}, true])
    assert.equal(api.actualProviderCost(value), null);
  assert.equal(api.actualProviderCost('0'), 0);
  assert.equal(api.actualProviderCost('.014'), 0.014);
  assert.equal(
    api.classifyApparelFailure('content policy rejection', 'provider'),
    'moderation'
  );
  assert.equal(
    api.classifyApparelFailure('image too small', 'postprocess'),
    'invalid_image'
  );
  assert.equal(
    api.classifyApparelFailure(
      'request rejected: insufficient balance',
      'provider'
    ),
    'provider_error'
  );
  const React = require('react');
  for (const locale of ['en', 'zh']) {
    const messages = JSON.parse(
      fs.readFileSync(
        `src/config/locale/messages/${locale}/admin/generation-log.json`,
        'utf8'
      )
    );
    const t = (key) =>
      key.split('.').reduce((value, key) => value[key], messages);
    const html = api.renderToStaticMarkup(
      React.createElement(api.GenerationLogView, {
        data,
        filters: { period: 'today' },
        t,
      })
    );
    assert(!/<img|<video|private\.example|outputKey/.test(html));
    assert(html.includes('bg-primary/10'));
    fs.writeFileSync(path.join(out, `fixture-${locale}.html`), html);
  }
  fs.writeFileSync(
    path.join(out, 'fixtures.json'),
    JSON.stringify(data, null, 2)
  );
  fs.writeFileSync(
    path.join(out, 'checks.json'),
    JSON.stringify(
      {
        apimartCostUsd: 0,
        fixtures: 5,
        reservationsExcluded: true,
        success: 3,
        failed: 2,
        missingCost: 1,
        knownSubtotalUsd: 0.0395,
        unrefundedRed: true,
        actualRefundLedgerChecked: true,
        filters: true,
        privacyProjection: true,
        providerMissingCost: true,
      },
      null,
      2
    )
  );
  // Exercise terminal failure persistence and retryable polling without a provider request.
  const queryEntry = path.join(cache, 'query.ts');
  fs.writeFileSync(
    queryEntry,
    "export {POST} from '@/app/api/apparel/query/route';"
  );
  const mocks = {
    '@/shared/models/user':
      'export const getUserInfo=async()=>({id:"fixture-owner"}); export const appendUserToResult=async(rows)=>rows;',
    '@/shared/models/ai_task':
      'export const findAITaskById=async()=>globalThis.fixtureTask; export const updateAITaskById=async(id,update)=>{globalThis.fixtureUpdates.push(update);return update;};',
    '@/shared/services/apparel': `export const APPAREL_SCENE_PREFIX='apparel-'; export const getApimartKey=async()=>"fixture-key";
      export const getImageEdit=async()=>{if(globalThis.fixturePollingError)throw new Error("network query temporarily failed");return globalThis.fixtureState;};
      export const parseTaskOptions=()=>({tool:'ghost',settings:{}});
      export const processResult=async()=>{throw new Error("controlled post-processing failure");};
      export const getPreviewUrl=async()=>{throw new Error("unexpected storage request");};
      export const getPrivateStorage=async()=>{throw new Error("unexpected storage request");};
      export const outputKeyFor=()=>''; export const usdToMicros=value=>Math.round(value*1000000);`,
  };
  await esbuild.build({
    entryPoints: [queryEntry],
    outfile: path.join(cache, 'query.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    tsconfig: 'tsconfig.json',
    plugins: [
      {
        name: 'controlled-query',
        setup(build) {
          build.onResolve({ filter: /^@\// }, (args) =>
            mocks[args.path]
              ? { path: args.path, namespace: 'fixture' }
              : undefined
          );
          build.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => ({
            contents: mocks[args.path],
            loader: 'js',
          }));
        },
      },
    ],
  });
  const { POST } = require(path.resolve(cache, 'query.cjs'));
  global.fixtureTask = {
    id: 'fixture-query',
    userId: 'fixture-owner',
    provider: 'apimart',
    scene: 'apparel-ghost',
    options: '{}',
    status: 'pending',
    creditId: 'fixture-consumption',
    apiCostMicros: 14000,
    apiCostActual: false,
    createdAt: new Date(),
  };
  const request = () =>
    new Request('http://local/api/apparel/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'fixture-query' }),
    });
  global.fixtureUpdates = [];
  global.fixtureState = {
    status: 'failed',
    reason: 'content policy refusal',
    costUsd: 0.003,
  };
  await POST(request());
  assert.equal(global.fixtureUpdates[0].failureReason, 'moderation');
  assert.equal(global.fixtureUpdates[0].creditId, 'fixture-consumption');
  assert.equal(global.fixtureUpdates[0].apiCostMicros, 3000);
  assert.equal(global.fixtureUpdates[0].apiCostActual, true);
  global.fixtureUpdates = [];
  global.fixtureState = {
    status: 'success',
    imageUrl: 'controlled-not-fetched',
    costUsd: 0.014,
  };
  await POST(request());
  assert.equal(global.fixtureUpdates[0].failureReason, 'postprocess');
  assert.equal(global.fixtureUpdates[0].apiCostMicros, 14000);
  assert.equal(global.fixtureUpdates[0].apiCostActual, true);
  global.fixtureUpdates = [];
  global.fixturePollingError = true;
  await POST(request());
  assert.equal(global.fixtureUpdates.length, 0);
  global.fixtureTask.createdAt = new Date(Date.now() - 11 * 60 * 1000);
  await POST(request());
  assert.equal(global.fixtureUpdates[0].failureReason, 'timeout');
  assert.equal(global.fixtureUpdates[0].creditId, 'fixture-consumption');
  fs.writeFileSync(
    path.join(out, 'query-failures.json'),
    JSON.stringify(
      {
        providerPaidFailure: true,
        postprocessPaidFailure: true,
        refundCreditIdPassed: true,
        transientPollingNoRefund: true,
        terminalTimeout: true,
        apimartCostUsd: 0,
      },
      null,
      2
    )
  );
  const generateEntry = path.join(cache, 'generate.ts');
  fs.writeFileSync(
    generateEntry,
    "export {POST} from '@/app/api/apparel/generate/route';"
  );
  const realModel = JSON.stringify(
    path.resolve('src/shared/models/ai_task.ts')
  );
  const realService = JSON.stringify(
    path.resolve('src/shared/services/apparel.ts')
  );
  const generateMocks = {
    ...mocks,
    '@/shared/models/credit':
      'export const getRemainingCredits=async()=>10;export const grantCreditsForNewUser=async()=>{throw new Error("unexpected signup");};',
    '@/shared/models/ai_task': `import {createAITask as create,updateAITaskById as update} from ${realModel}; export const createAITask=async(task)=>{globalThis.generateOrder.push("charge");return create(task);}; export const updateAITaskById=async(id,values)=>{globalThis.generateUpdates.push({...values,id});return update(id,values);};`,
    '@/shared/services/apparel': `export {apparelScene,inputKeyPrefix} from ${realService};export const getApimartKey=async()=>"fixture-key";export const signPrivateUrl=async()=>"controlled-not-fetched";export const usdToMicros=value=>Math.round(value*1000000);export const startImageEdit=async()=>{globalThis.generateOrder.push("provider");throw new Error("apimart /images/generations failed: controlled 500");};`,
    '@/shared/services/apparel-rate':
      'export const reserveApparel=async()=>["fixture-reservation"];export const claimApparel=async()=>true;export const releaseApparel=async()=>{};',
  };
  await esbuild.build({
    entryPoints: [generateEntry],
    outfile: path.join(cache, 'generate.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    tsconfig: 'tsconfig.json',
    plugins: [
      {
        name: 'controlled-generate',
        setup(build) {
          build.onResolve({ filter: /^@\// }, (args) =>
            generateMocks[args.path]
              ? { path: args.path, namespace: 'fixture' }
              : undefined
          );
          build.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => ({
            contents: generateMocks[args.path],
            loader: 'js',
            resolveDir: process.cwd(),
          }));
        },
      },
    ],
  });
  await db.insert(api.credit).values({
    id: 'submission-grant',
    userId: 'fixture-owner',
    transactionNo: 'submission-grant',
    transactionType: 'grant',
    scene: 'trial',
    credits: 10,
    remainingCredits: 10,
    status: 'active',
  });
  process.env.DATABASE_PROVIDER = 'sqlite';
  process.env.DATABASE_URL = `file:${databasePath}`;
  global.generateOrder = [];
  global.generateUpdates = [];
  await require(path.resolve(cache, 'generate.cjs')).POST(
    new Request('http://local/api/apparel/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'ghost',
        inputKey: api.inputKeyPrefix('fixture-owner') + 'abc123.jpg',
      }),
    })
  );
  assert.deepEqual(global.generateOrder, ['charge', 'provider']);
  assert.equal(global.generateUpdates[0].status, 'failed');
  assert.equal(global.generateUpdates[0].failureReason, 'provider_error');
  assert(global.generateUpdates[0].creditId);
  const after = await api.getGenerationLog({ status: 'failed' }, db, now);
  const submitted = after.rows.find(
    (row) => row.id === global.generateUpdates[0].id
  );
  assert(submitted);
  assert.equal(submitted.failureReason, 'provider_error');
  assert.equal(Boolean(submitted.refunded), true);
  assert.equal(submitted.costMicros, null);
  assert.equal(
    (
      await client.execute(
        "select remaining_credits from credit where id='submission-grant'"
      )
    ).rows[0].remaining_credits,
    10
  );
  fs.writeFileSync(
    path.join(out, 'submission-failure.json'),
    JSON.stringify(
      {
        logCreatedBeforeProvider: true,
        failedSubmissionLoggedInSQL: true,
        category: 'provider_error',
        realCreditLedgerRefund: true,
        fullRefund: true,
        apimartCostUsd: 0,
      },
      null,
      2
    )
  );
  // Return the screenshot fixture to precisely the five acceptance rows.
  await client.execute({
    sql: 'delete from ai_task where id=?',
    args: [submitted.id],
  });
  client.close();
  console.log(
    'Generation log controlled SQL fixtures passed; APIMart spend $0.'
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
