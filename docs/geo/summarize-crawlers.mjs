#!/usr/bin/env node
// Streaming JSONL / gzip input; no network. Days follow the log's written timezone.
import { createReadStream } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';

const files = process.argv.slice(2);
if (!files.length) {
  console.error(
    'Usage: node docs/geo/summarize-crawlers.mjs log.jsonl [log.jsonl.gz ...]'
  );
  process.exit(1);
}
const bots = new Set([
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'bingbot',
  'PerplexityBot',
  'ClaudeBot',
  'Googlebot',
]);
const counts = new Map();
let invalid = 0;
for (const file of files) {
  const input = createReadStream(file);
  const stream = file.endsWith('.gz') ? input.pipe(createGunzip()) : input;
  input.on('error', (error) => stream.destroy(error));
  for await (const line of createInterface({
    input: stream,
    crlfDelay: Infinity,
  })) {
    if (!line.trim()) continue;
    try {
      const row = JSON.parse(line);
      if (
        !/^\d{4}-\d{2}-\d{2}T/.test(row.time) ||
        !bots.has(row.bot) ||
        typeof row.path !== 'string' ||
        !Number.isInteger(row.status) ||
        row.status < 100 ||
        row.status > 599
      )
        throw new Error('invalid');
      const path = row.path.split('?')[0];
      const key = JSON.stringify([row.time.slice(0, 10), row.bot, path]);
      const group = counts.get(key) || {
        requests: 0,
        success: 0,
        redirect: 0,
        denied: 0,
        missing: 0,
        server_error: 0,
        other: 0,
      };
      group.requests++;
      const status = row.status;
      group[
        status >= 200 && status < 300
          ? 'success'
          : status >= 300 && status < 400
            ? 'redirect'
            : [401, 403, 429].includes(status)
              ? 'denied'
              : status === 404
                ? 'missing'
                : status >= 500
                  ? 'server_error'
                  : 'other'
      ]++;
      counts.set(key, group);
    } catch {
      invalid++;
    }
  }
}
// Quote fields, including a spreadsheet formula-injection guard for URL paths.
const csv = (value) =>
  '"' +
  String(value)
    .replace(/^[=+@-]/, "'$&")
    .replaceAll('"', '""') +
  '"';
console.log(
  'day,bot,path,requests,success,redirect,denied,missing,server_error,other'
);
for (const [key, row] of [...counts.entries()].sort(([a], [b]) =>
  a.localeCompare(b)
)) {
  console.log([...JSON.parse(key), ...Object.values(row)].map(csv).join(','));
}
if (invalid) {
  console.error(`Skipped malformed records: ${invalid}`);
  process.exitCode = 2;
}
