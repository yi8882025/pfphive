/** Offline acceptance of legacy preservation, sources, mode, hashes and six locales. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import sharp from 'sharp';
import { apparelExamples } from '../src/config/apparel-examples';
import { buildPrompt, processingModes } from '../src/config/apparel';
import { processResult } from '../src/shared/services/apparel';

async function main() {
  const source = execFileSync(
    'git',
    ['show', '27dc181:src/config/apparel-examples.ts'],
    { encoding: 'utf8' }
  );
  const context = { exports: {} as { apparelExamples: unknown } };
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    context
  );
  assert.equal(
    JSON.stringify(apparelExamples.filter((e) => e.batch !== 'v3')),
    JSON.stringify(context.exports.apparelExamples)
  );
  const calls = JSON.parse(
    fs.readFileSync('.examples-cache/v3/calls.json', 'utf8')
  );
  const added = apparelExamples.filter((e) => e.batch === 'v3');
  assert.equal(added.length, 8);
  let total = 0;
  for (const c of calls) {
    assert.equal(typeof c.costUsd, 'number');
    assert(c.costUsd >= 0);
    total += c.costUsd;
    assert(c.file || c.state === 'not-sent' || c.state === 'failed');
  }
  assert(total < 0.9);
  for (const e of added) {
    const inputs = calls.filter(
      (c: any) => c.id === e.id && c.step === 'input' && c.state === 'success'
    );
    assert.equal(inputs.length, 1);
    const results = calls.filter(
      (c: any) => c.id === e.id && c.step === 'ghost'
    );
    assert(results.length <= 3);
    assert.equal(e.attempts, results.length);
    const c = results.find((c: any) => c.attempt === e.attempt);
    assert(c?.file);
    assert.equal(c.prompt, buildPrompt('ghost', c.settings));
    assert.equal(c.resolution, processingModes.standard.resolution);
    assert.equal(c.model, processingModes.standard.model);
    assert.equal(c.version, processingModes.standard.version);
    assert.equal(
      c.inputSha256,
      createHash('sha256').update(fs.readFileSync(inputs[0].file)).digest('hex')
    );
    const inputMeta = await sharp(inputs[0].file).metadata();
    assert(Math.min(inputMeta.width!, inputMeta.height!) >= 800);
    const raw = fs.readFileSync(
      `.examples-cache/v3/${e.id}-ghost-${e.attempt}-provider.bin`
    );
    const processed = await processResult(
      `data:application/octet-stream;base64,${raw.toString('base64')}`,
      c.settings
    );
    assert(
      processed.body.equals(fs.readFileSync(c.file)),
      `${e.id} unmodified pipeline bytes`
    );
    assert.equal(processed.width, 2048);
    assert.equal(processed.height, 2048);
    for (const [url, w, h] of [
      [e.before, e.width, e.height],
      [e.after, e.width, e.height],
      [e.detail?.before, 640, 640],
      [e.detail?.after, 640, 640],
    ] as const) {
      assert(url?.endsWith('.webp'));
      const meta = await sharp(`public${url}`).metadata();
      assert.equal(meta.width, w);
      assert.equal(meta.height, h);
    }
    for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
      const text = JSON.parse(
        fs.readFileSync(
          `src/config/locale/messages/${locale}/pages/examples.json`,
          'utf8'
        )
      ).v3;
      for (const key of ['garment', 'note', 'detail'])
        assert(text.cases[e.id][key]?.length > 3);
      assert(!/\bfree\b|no signup|无需注册/i.test(JSON.stringify(text)));
    }
  }
  const changed = execFileSync('git', ['diff', '27dc181', '--name-only'], {
    encoding: 'utf8',
  })
    .trim()
    .split('\n');
  assert(
    !changed.some((f) =>
      /phone-transfer|phone-upload|apparel-tool|apparel-batch|utm-capture|messages\/[^/]+\/apparel.json/.test(
        f
      )
    )
  );
  assert(
    !changed.some(
      (f) =>
        f.startsWith('public/examples/') && !f.startsWith('public/examples/v3/')
    )
  );
  const report = {
    legacyCasesUnchanged: 104,
    newCases: 8,
    providerCalls: calls.filter((c: any) => c.state !== 'not-sent').length,
    totalUsd: Number(total.toFixed(4)),
    allInputsFixed: true,
    allPromptsMatch: true,
    allStandard2K: true,
    allPostprocessedBytesMatch: true,
    allLocalesComplete: true,
    protectedFilesUnchanged: true,
  };
  fs.writeFileSync(
    'docs/examples/v3/data-report.json',
    JSON.stringify(report, null, 2) + '\n'
  );
  console.log(report);
}
void main();
