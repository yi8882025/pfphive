const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const generate = require('@/app/api/apparel/generate/route');
const query = require('@/app/api/apparel/query/route');
const { getRemainingCredits } = require('@/shared/models/credit');
const { findAITaskById } = require('@/shared/models/ai_task');
const {
  toolConfigs,
  processingModes,
  parseProcessingMode,
  canvasSize,
  STANDARD_API_COST_USD,
} = require('@/config/apparel');
const post = (body) =>
  new Request('http://local/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const call = async (fn, body) => (await fn(post(body))).json();
exports.main = async () => {
  const client = global.modeClient;
  const user = global.modeUser.id;
  const dir = global.modeEvidence;
  const live = global.modeLive;
  const ledgerFile = path.join(dir, 'live-log.jsonl');
  for (const id of [user, 'mode-race'])
    await client.execute({
      sql: 'INSERT INTO user(id,name,email,email_verified) VALUES(?,?,?,1)',
      args: [id, id, id + '@example.test'],
    });
  for (const [id, credits] of [
    [user, 20],
    ['mode-race', 2],
  ])
    await client.execute({
      sql: "INSERT INTO credit(id,user_id,transaction_no,transaction_type,credits,remaining_credits,status) VALUES(?,?,?,'grant',?,?,'active')",
      args: ['grant-' + id, id, 'grant-' + id, credits, credits],
    });
  const garment = fs.readFileSync('public/examples/c1-input.jpg');
  const sourceKey = `apparel/${user}/input/00000000-0000-0000-0000-000000000001.jpg`;
  global.modeObjects.set(sourceKey, garment);
  // Prefix contract from the real service, never accept another owner's photo.
  const { inputKeyPrefix } = require('@/shared/services/apparel');
  const inputKey =
    inputKeyPrefix(user) + '00000000-0000-0000-0000-000000000001.jpg';
  global.modeObjects.set(inputKey, garment);
  const body = (processingMode) => ({
    tool: 'ghost',
    inputKey,
    settings: toolConfigs.ghost.defaults,
    ...(processingMode === undefined ? {} : { processingMode }),
  });
  const nativeFetch = global.fetch;
  let posts = 0;
  let forceFailure = false;
  let forceStartFailure = false;
  const resolutions = [];
  let currentMode = 'basic';
  let actualSpend = 0;
  let actualTask;
  function log(row) {
    fs.appendFileSync(
      ledgerFile,
      JSON.stringify({ at: new Date().toISOString(), ...row }) + '\n'
    );
  }
  global.fetch = async (url, options) => {
    if (!String(url).startsWith('https://api.apimart.ai/'))
      return nativeFetch(url, options);
    if (options?.method === 'POST') {
      const request = JSON.parse(options.body);
      const mode = request.resolution === '2K' ? 'standard' : 'basic';
      assert.equal(request.resolution, processingModes[currentMode].resolution);
      assert.equal(request.model, 'gpt-image-2.5-ext');
      assert.equal(request.version, 'sunburst');
      posts++;
      resolutions.push(request.resolution);
      if (live) {
        if (posts > 2 || actualSpend + processingModes[mode].apiCostUsd > 0.03)
          throw Error('Budget exceeded');
        log({
          step: 'uncertain',
          call: posts,
          mode,
          resolution: request.resolution,
          reservedUsd: processingModes[mode].apiCostUsd,
        });
        const response = await nativeFetch(url, options);
        const parsed = await response.clone().json();
        actualTask = parsed?.data?.[0]?.task_id || parsed?.data?.id;
        if (!actualTask)
          throw Error('Submission uncertain: stop, do not resubmit');
        log({
          step: 'submitted',
          call: posts,
          mode,
          taskId: actualTask,
          resolution: request.resolution,
        });
        return response;
      }
      if (forceStartFailure)
        return Response.json(
          { error: { message: 'Controlled provider start rejected' } },
          { status: 500 }
        );
      return Response.json({ data: [{ task_id: `controlled-${posts}` }] });
    }
    if (live) {
      const response = await nativeFetch(url, options);
      const parsed = await response.clone().json();
      const data = parsed?.data;
      if (data?.status === 'failed') {
        log({
          step: 'failed',
          taskId: actualTask,
          actualCost: data.cost ?? null,
        });
        throw Error('Live generation failed; no retries');
      }
      if (data?.status === 'completed') {
        if (data.cost === null || data.cost === undefined || data.cost === '') {
          global.modeFatalError = 'Unknown actual cost; stop next submission';
          throw Error(global.modeFatalError);
        }
        const cost = Number(data.cost);
        if (!Number.isFinite(cost) || cost < 0)
          throw Error('Invalid actual cost');
        actualSpend += cost;
        log({
          step: 'completed',
          taskId: actualTask,
          mode: currentMode,
          costUsd: cost,
          totalCostUsd: actualSpend,
        });
        assert(actualSpend <= 0.03);
        assert.equal(cost, processingModes[currentMode].apiCostUsd);
      }
      return response;
    }
    return Response.json({
      data: forceFailure
        ? {
            status: 'failed',
            error: { message: 'Controlled generation failure' },
          }
        : {
            status: 'completed',
            cost: processingModes[currentMode].apiCostUsd,
            result: {
              images: [
                {
                  url: ['data:image/jpeg;base64,' + garment.toString('base64')],
                },
              ],
            },
          },
    });
  };
  const checks = [];
  const results = [];
  for (const mode of ['basic', 'standard']) {
    currentMode = mode;
    const before = await getRemainingCredits(user);
    const response = await call(generate.POST, body(mode));
    assert.equal(response.code, 0, JSON.stringify(response));
    assert.equal(
      await getRemainingCredits(user),
      before - processingModes[mode].creditsPerImage
    );
    const task = await findAITaskById(response.data.id);
    assert.equal(JSON.parse(task.options).processingMode, mode);
    assert.equal(task.costCredits, processingModes[mode].creditsPerImage);
    assert(task.creditId);
    let state;
    const since = Date.now();
    do {
      state = await call(query.POST, { id: task.id });
      if (global.modeFatalError) throw Error(global.modeFatalError);
      if (['success', 'failed'].includes(state.data?.status)) break;
      await new Promise((resolve) => setTimeout(resolve, 2500));
    } while (Date.now() - since < 10 * 60000);
    assert.equal(state.data.status, 'success', JSON.stringify(state));
    assert.equal(state.data.width, 2048);
    assert.equal(state.data.height, 2048);
    assert(!JSON.stringify(state).includes('api.apimart'));
    const finished = await findAITaskById(task.id);
    assert.equal(
      finished.apiCostMicros,
      Math.round(processingModes[mode].apiCostUsd * 1e6)
    );
    const output = global.modeObjects.get(
      JSON.parse(finished.options).outputKey
    );
    assert.equal((await sharp(output).metadata()).width, 2048);
    if (live)
      fs.writeFileSync(path.join(dir, `live-${mode}-result.jpg`), output);
    results.push({
      mode,
      resolution: processingModes[mode].resolution,
      credits: task.costCredits,
      taskId: task.taskId,
      outputWidth: state.data.width,
      outputHeight: state.data.height,
      costUsd: live ? processingModes[mode].apiCostUsd : 0,
    });
  }
  checks.push(
    'basic 1K/1 credit and standard 2K/2 credits; real ledger and identical 2048px output; private-result URL contract'
  );
  if (!live) {
    currentMode = 'standard';
    let before = await getRemainingCredits(user);
    const response = await call(generate.POST, body('standard'));
    assert.equal(response.code, 0);
    assert.equal(await getRemainingCredits(user), before - 2);
    forceFailure = true;
    const failed = await call(query.POST, { id: response.data.id });
    assert.equal(failed.data.status, 'failed');
    assert.equal(await getRemainingCredits(user), before);
    await call(query.POST, { id: response.data.id });
    assert.equal(await getRemainingCredits(user), before);
    forceFailure = false;
    checks.push(
      'standard terminal failure refunds exactly 2 credits; repeated query never refunds twice'
    );
    forceStartFailure = true;
    before = await getRemainingCredits(user);
    const rejected = await call(generate.POST, body('standard'));
    assert.equal(rejected.message, 'generate_failed');
    assert.equal(await getRemainingCredits(user), before);
    forceStartFailure = false;
    checks.push(
      'paid-call start rejection marks task FAILED and refunds actual mode charge'
    );
    const oldPosts = posts;
    const invalid = await call(generate.POST, body('premium'));
    assert.equal(invalid.message, 'bad_request');
    assert.equal(posts, oldPosts);
    checks.push('invalid mode rejected before any provider call');
    const tampered = body('standard');
    tampered.costCredits = 0;
    const charged = await call(generate.POST, tampered);
    assert.equal(charged.code, 0);
    assert.equal((await findAITaskById(charged.data.id)).costCredits, 2);
    checks.push('client-supplied cost ignored; server owns charge');
    global.modeUser = { id: 'mode-race', email: 'race@example.test' };
    const raceInput =
      inputKeyPrefix('mode-race') + '00000000-0000-0000-0000-000000000001.jpg';
    global.modeObjects.set(raceInput, garment);
    const raceBody = { ...body('standard'), inputKey: raceInput };
    const racePosts = posts;
    const outcomes = await Promise.all([
      call(generate.POST, raceBody),
      call(generate.POST, raceBody),
    ]);
    assert.equal(
      outcomes.filter((x) => x.code === 0).length,
      1,
      JSON.stringify(outcomes)
    );
    assert.equal(posts - racePosts, 1);
    assert.equal(await getRemainingCredits('mode-race'), 0);
    checks.push(
      'two concurrent standard submissions with 2 credits allow one provider POST; no untracked paid task'
    );
    assert.equal(3 * processingModes.standard.creditsPerImage, 6);
    assert.equal(processingModes.standard.apiCostUsd, STANDARD_API_COST_USD);
    assert.equal(parseProcessingMode(undefined), 'basic');
    assert.equal(parseProcessingMode(null), null);
    assert.deepEqual(canvasSize('1:1'), { width: 2048, height: 2048 });
    checks.push(
      '3 standard images total 6 credits; default basic; shared standard cost keeps balance estimate correct'
    );
  }
  if (!live) {
    const { getGenerationLog } = require('@/shared/models/generation-log');
    const log = await getGenerationLog({ period: 'today' });
    const successes = log.rows.filter((row) => row.status === 'success');
    assert.equal(successes.length, 2);
    for (const mode of ['basic', 'standard']) {
      const row = successes.find((entry) => entry.mode === mode);
      assert(row);
      assert.equal(row.costCredits, processingModes[mode].creditsPerImage);
      assert.equal(
        row.costMicros,
        Math.round(processingModes[mode].apiCostUsd * 1e6)
      );
    }
    const failures = log.rows.filter((row) => row.status === 'failed');
    assert.equal(failures.length, 2);
    assert(
      failures.every(
        (row) =>
          row.mode === 'standard' &&
          row.refunded &&
          row.costCredits === 2 &&
          row.failureReason === 'provider_error' &&
          row.costMicros === null
      )
    );
    assert(
      log.rows
        .filter((row) => row.status === 'pending')
        .every((row) => row.costMicros === null)
    );
    assert(!JSON.stringify(log).includes('outputKey'));
    assert(!JSON.stringify(log).includes('image/jpeg'));
    const raw = await client.execute(
      "SELECT processing_mode, api_cost_actual, api_cost_micros, status, failure_reason FROM ai_task WHERE scene LIKE 'apparel-%'"
    );
    assert.equal(raw.rows.filter((row) => row.api_cost_actual === 1).length, 2);
    checks.push(
      'real generation log keeps both mode charges/provider-recorded costs; standard failures classified and refunded; pending/unknown costs stay null; no image data projected'
    );
    fs.writeFileSync(
      path.join(dir, 'cross-layer.json'),
      JSON.stringify(
        {
          passed: true,
          actualApimartSpendUsd: 0,
          simulatedProviderCostUsd: log.summary.costUsd,
          rows: log.rows,
          rawRows: raw.rows,
        },
        null,
        2
      )
    );
  }
  global.fetch = nativeFetch;
  const summary = {
    passed: true,
    checks,
    results,
    apiCostUsd: actualSpend,
    providerPosts: posts,
    live,
  };
  fs.writeFileSync(
    path.join(dir, live ? 'live.json' : 'controlled.json'),
    JSON.stringify(summary, null, 2)
  );
  console.log(JSON.stringify(summary, null, 2));
};
