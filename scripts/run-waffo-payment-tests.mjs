// Accepts only a receipt file for a separately provisioned sandbox; never loads .env.
import { readFileSync, lstatSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { spawn } from 'node:child_process';
const args = process.argv.slice(2);
let remoteFile;
let pattern;
for (let i = 0; i < args.length; i += 2) {
  if (
    !args[i + 1] ||
    !['--remote-file', '--test-name-pattern'].includes(args[i])
  ) {
    console.error(
      'Usage: node scripts/run-waffo-payment-tests.mjs [--remote-file /absolute/receipt.json] [--test-name-pattern pattern]'
    );
    process.exit(2);
  }
  if (args[i] === '--remote-file') remoteFile = args[i + 1];
  else pattern = args[i + 1];
}
const env = { ...process.env };
delete env.WAFFO_TEST_DATABASE_FILE;
let sensitive = [];
if (remoteFile) {
  const file = remoteFile;
  const info = lstatSync(file);
  if (
    !isAbsolute(file) ||
    !info.isFile() ||
    (info.mode & 0o777) !== 0o600 ||
    info.uid !== process.getuid()
  )
    throw new Error(
      'Receipt must be an owned absolute regular file with mode 0600'
    );
  const receipt = JSON.parse(readFileSync(file, 'utf8'));
  sensitive = [receipt.authToken, receipt.url, receipt.safetyToken].filter(
    Boolean
  );
  env.WAFFO_TEST_DATABASE_FILE = file;
}
// Do not accidentally pass a production connection through inherited environment variables.
delete env.DATABASE_URL;
delete env.DATABASE_AUTH_TOKEN;
env.DATABASE_PROVIDER = 'sqlite';
const redact = (value) => {
  for (const secret of sensitive)
    value = value.split(secret).join('[REDACTED]');
  return value.replace(
    /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
    '[REDACTED_JWT]'
  );
};
const child = spawn(
  process.execPath,
  [
    '--import',
    'tsx',
    '--test',
    ...(pattern ? ['--test-name-pattern', pattern] : []),
    'tests/waffo-test-database.test.ts',
    'tests/waffo-payment.test.ts',
  ],
  { env, stdio: ['ignore', 'pipe', 'pipe'] }
);
for (const stream of [child.stdout, child.stderr]) {
  let pending = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    pending += chunk;
    const lines = pending.split('\n');
    pending = lines.pop();
    for (const line of lines) process.stdout.write(redact(line) + '\n');
  });
  stream.on('end', () => {
    if (pending) process.stdout.write(redact(pending));
  });
}
const timeout = setTimeout(() => {
  console.error('Payment test subprocess exceeded the 10 minute limit');
  child.kill('SIGTERM');
}, 600000);
child.on('error', (error) => {
  console.error('Test subprocess unavailable:', error.code || 'unknown');
});
child.on('close', (code) => {
  clearTimeout(timeout);
  process.exitCode = code ?? 1;
});
