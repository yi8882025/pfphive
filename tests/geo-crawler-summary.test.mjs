import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';

test('crawler summaries stream plain/gzip logs, group by day/bot/path and flag damaged records', () => {
  const dir = mkdtempSync(`${tmpdir()}/geo-logs-`);
  const row = (status, time = '2026-11-06T23:00:00+08:00', path = '/tool') =>
    JSON.stringify({ time, bot: 'OAI-SearchBot', path, status });
  try {
    writeFileSync(
      `${dir}/a.jsonl`,
      [row(200), row(403, undefined, '/tool?private=query')].join('\n') + '\n'
    );
    writeFileSync(
      `${dir}/b.jsonl.gz`,
      gzipSync(row(404, '2026-11-05T23:00:00+08:00') + '\n')
    );
    const result = spawnSync(
      process.execPath,
      [
        'docs/geo/summarize-crawlers.mjs',
        `${dir}/a.jsonl`,
        `${dir}/b.jsonl.gz`,
      ],
      { encoding: 'utf8' }
    );
    assert.equal(result.status, 0, result.stderr);
    assert(
      result.stdout.includes(
        '"2026-11-06","OAI-SearchBot","/tool","2","1","0","1","0","0","0"'
      )
    );
    assert(
      result.stdout.includes(
        '"2026-11-05","OAI-SearchBot","/tool","1","0","0","0","1","0","0"'
      )
    );
    assert(!result.stdout.includes('private'));
    writeFileSync(
      `${dir}/bad.jsonl`,
      'not json\n' + row(500, undefined, '=formula') + '\n'
    );
    const bad = spawnSync(
      process.execPath,
      ['docs/geo/summarize-crawlers.mjs', `${dir}/bad.jsonl`],
      { encoding: 'utf8' }
    );
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /Skipped malformed records: 1/);
    assert(bad.stdout.includes("'=formula"));
    const missing = spawnSync(
      process.execPath,
      ['docs/geo/summarize-crawlers.mjs', `${dir}/missing`],
      { encoding: 'utf8' }
    );
    assert.notEqual(missing.status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
