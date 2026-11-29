/** Offline provenance/data checks; never contacts APIMart, R2 or a database. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

import { models } from '../src/config/apparel';
import { apparelExamples } from '../src/config/apparel-examples';

async function main() {
  const evidenceDir = resolve(
    process.env.EXAMPLE_EVIDENCE_DIR ||
      join(tmpdir(), 'ghost-garment-examples-evidence')
  );
  assert(
    !evidenceDir.startsWith(resolve('docs/evidence')),
    'Evidence must stay outside docs/evidence'
  );
  mkdirSync(evidenceDir, { recursive: true });
  const examples = apparelExamples.filter((example) =>
    /^C[1-8][GAF]$/.test(example.id)
  );
  assert.equal(examples.length, 23);
  assert.equal(new Set(examples.map((example) => example.category)).size, 8);
  assert.equal(
    examples.filter((example) => example.view === 'angle').length,
    7
  );
  assert(!examples.some((example) => example.id === 'C5A'));
  const rows = readFileSync('.examples-cache/log.jsonl', 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((row) => row.run === 'garment-examples');
  const calls = new Map<string, any>();
  for (const row of rows) if (row.call) calls.set(row.call, row);
  for (const row of calls.values()) {
    assert.equal(row.step, 'completed');
    assert(Number.isFinite(row.costUsd) && row.costUsd >= 0);
    assert.deepEqual(row.model, models.edit);
    assert(row.taskId && row.prompt);
  }
  const actualCostUsd =
    Math.round(
      [...calls.values()].reduce((sum, row) => sum + row.costUsd, 0) * 1e6
    ) / 1e6;
  assert(actualCostUsd <= 0.35);
  const files = new Map<string, any>();
  for (const example of examples) {
    assert(example.attempt && example.attempt >= 1 && example.attempt <= 3);
    const key = example.id.slice(0, 2).toLowerCase();
    const shot =
      example.tool === 'flatlay'
        ? 'flatlay'
        : example.view === 'angle'
          ? 'angle'
          : 'ghost';
    const picked = `.examples-cache/${key}-${shot}.jpg`;
    assert(
      readFileSync(picked).equals(
        readFileSync(`.examples-cache/${key}-${shot}-try${example.attempt}.jpg`)
      ),
      `${example.id}: selected original differs`
    );
    assert(
      rows.some(
        (row) =>
          row.id === example.id.slice(0, 2) &&
          row.shot === shot &&
          row.step === 'pick' &&
          row.attempt === example.attempt
      )
    );
    for (const [publicPath, original] of [
      [example.before!, `.examples-cache/${key}-input.jpg`],
      [example.after!, picked],
    ]) {
      assert(existsSync(`public${publicPath}`), publicPath);
      const content = readFileSync(`public${publicPath}`);
      const web = await sharp(readFileSync(original))
        .flatten({ background: '#ffffff' })
        .resize({ width: 1024, height: 1024, fit: 'inside' })
        .jpeg({ quality: 84, mozjpeg: true })
        .toBuffer();
      assert(
        content.equals(web),
        `${publicPath}: web copy does not match untouched selected output`
      );
      const metadata = await sharp(content).metadata();
      assert.equal(metadata.width, 1024);
      assert.equal(metadata.height, 1024);
      files.set(publicPath, {
        path: publicPath,
        sha256: createHash('sha256').update(content).digest('hex'),
        bytes: content.length,
        width: metadata.width,
        height: metadata.height,
      });
    }
    for (const locale of ['en', 'zh', 'es', 'pt', 'vi', 'ja']) {
      const { example: messages } = JSON.parse(
        readFileSync(
          `src/config/locale/messages/${locale}/apparel.json`,
          'utf8'
        )
      );
      assert(
        messages.cases[example.id]?.garment &&
          messages.cases[example.id]?.point,
        `${locale} ${example.id}`
      );
      if (example.note)
        assert(messages.notes[example.note], `${locale} ${example.note}`);
    }
    if (example.view === 'angle')
      assert(example.note?.startsWith('unseen_side'));
  }
  assert.equal(files.size, 31);
  assert.equal(
    examples.find((example) => example.id === 'C1F')?.note,
    'neckline_shallower'
  );
  const report = {
    passed: true,
    model: models.edit,
    samples: 8,
    results: 23,
    publicImages: files.size,
    paidCalls: calls.size,
    actualCostUsd,
    budgetUsd: 0.35,
    selectedAttempts: Object.fromEntries(
      examples.map((example) => [example.id, example.attempt])
    ),
    allSixLocalesComplete: true,
    webCopiesMatchSelectedOutputs: true,
    files: [...files.values()],
  };
  writeFileSync(
    join(evidenceDir, 'verification.json'),
    JSON.stringify(report, null, 2) + '\n'
  );
  writeFileSync(
    join(evidenceDir, 'ledger.json'),
    JSON.stringify([...calls.values()], null, 2) + '\n'
  );
  console.log(JSON.stringify({ ...report, files: undefined }, null, 2));
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
