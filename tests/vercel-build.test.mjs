import assert from 'node:assert/strict';
import test from 'node:test';
import { runVercelBuild } from '../scripts/vercel-build.mjs';

test('preview without database credentials only compiles the application', () => {
  const calls = [];
  assert.equal(runVercelBuild({ VERCEL_ENV: 'preview' }, (command, args) => {
    calls.push([command, ...args]);
    return { status: 0 };
  }), 0);
  assert.deepEqual(calls, [['pnpm', 'exec', 'next', 'build']]);
});

test('production retains migration, RBAC initialization and compilation in order', () => {
  const calls = [];
  const env = { VERCEL_ENV: 'production', ADMIN_EMAIL: 'release@example.invalid' };
  assert.equal(runVercelBuild(env, (command, args, options) => {
    assert.equal(options.env, env);
    calls.push([command, ...args]);
    return { status: 0 };
  }), 0);
  assert.deepEqual(calls, [
    ['pnpm', 'exec', 'drizzle-kit', 'migrate', '--config=src/core/db/config.ts'],
    ['pnpm', 'exec', 'tsx', 'scripts/init-rbac.ts', '--admin-email=release@example.invalid'],
    ['pnpm', 'exec', 'next', 'build'],
  ]);
});

test('a failed production migration stops before RBAC and application build', () => {
  let count = 0;
  assert.equal(runVercelBuild({ VERCEL_ENV: 'production' }, () => {
    count++;
    return { status: 7 };
  }), 7);
  assert.equal(count, 1);
});

test('a failed preview compilation stays failed', () => {
  let count = 0;
  assert.equal(runVercelBuild({ VERCEL_ENV: 'preview' }, () => {
    count++;
    return { status: 2 };
  }), 2);
  assert.equal(count, 1);
});
