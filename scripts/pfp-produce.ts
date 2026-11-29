/**
 * Generates a production batch with APIMart under a hard USD budget (spec §5 step 2).
 *
 *   DATABASE_PROVIDER=sqlite DATABASE_URL=file:./work/pfphive.db \
 *     npx tsx scripts/pfp-produce.ts work/batches/<id>/plan.json [--limit N]
 *
 * plan.json: { batch, model, budgetUsd, suffix: { pfp, banner }, items: [{ type, prompt, tags, alt }] }
 *
 * - Spend is measured from the account balance (before − now), so the budget holds even if a
 *   task response has no cost field. A new task starts only if spent + running × max seen cost
 *   + one more stays within budgetUsd.
 * - Progress is kept in state.json; re-running skips finished items, so it can be resumed.
 * - Writes manifest.json (successful items only) for scripts/pfp-import.ts.
 * - Never prints the API key or provider response bodies.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { eq } from 'drizzle-orm';

import { db } from '@/core/db';
import { config } from '@/config/db/schema';

const BASE = 'https://api.apimart.ai/v1';
const MODEL = 'gpt-image-2.5-ext';
const CONCURRENCY = 4;
const START_ESTIMATE = 0.03; // conservative until a real cost is observed

type Item = { type: 'pfp' | 'banner' | 'pair'; prompt: string; tags: string[]; alt: string; [extra: string]: unknown };
type Plan = { batch: string; model: string; budgetUsd: number; suffix: Record<string, string>; items: Item[] };
type Done = { file: string; costUsd: number | null };
type State = { balanceStart: number; done: Record<string, Done>; failed: Record<string, string> };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function apiKey() {
  const [row] = await db().select({ value: config.value }).from(config).where(eq(config.name, 'apimart_api_key'));
  if (!row?.value) throw new Error('apimart_api_key missing in config');
  return row.value.trim();
}

async function call(key: string, p: string, init: RequestInit = {}) {
  const res = await fetch(BASE + p, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-APIMart-Response-Version': '2026-07-27', ...init.headers },
    signal: AbortSignal.timeout(45_000),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, body };
}

async function balance(key: string) {
  const r = await call(key, '/user/balance');
  const v = Number(r.body?.remain_balance);
  if (!r.ok || !Number.isFinite(v)) throw new Error(`balance check failed (HTTP ${r.status})`);
  return v;
}

async function main() {
  const planPath = process.argv[2];
  if (!planPath) throw new Error('usage: pfp-produce.ts <plan.json> [--limit N]');
  const li = process.argv.indexOf('--limit');
  const limit = li > 0 ? Number(process.argv[li + 1]) : Infinity;
  const dir = path.dirname(path.resolve(planPath));
  const plan = JSON.parse(readFileSync(planPath, 'utf8')) as Plan;
  const statePath = path.join(dir, 'state.json');
  const key = await apiKey();

  const state: State = existsSync(statePath)
    ? JSON.parse(readFileSync(statePath, 'utf8'))
    : { balanceStart: await balance(key), done: {}, failed: {} };
  const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2));
  save();

  const spent = async () => Math.max(0, state.balanceStart - (await balance(key)));
  let maxCost = Math.max(START_ESTIMATE, ...Object.values(state.done).map((d) => d.costUsd ?? 0));
  const todo = plan.items.map((it, i) => ({ it, n: String(i + 1).padStart(3, '0') })).filter((x) => !state.done[x.n]).slice(0, limit);
  console.log(`batch ${plan.batch}: ${Object.keys(state.done).length} done, ${todo.length} to run, budget $${plan.budgetUsd}`);

  let running = 0;
  let failStreak = 0;
  let stop = '';

  async function runOne(n: string, it: Item) {
    const prompt = `${it.prompt} ${plan.suffix[it.type] ?? ''}`.trim();
    const sub = await call(key, '/images/generations', {
      method: 'POST',
      headers: { 'Idempotency-Key': `${plan.batch}-${n}` },
      body: JSON.stringify({ model: MODEL, prompt, size: it.type === 'banner' || it.type === 'pair' ? '16:9' : '1:1', resolution: '1K', n: 1 }),
    });
    const taskId = sub.body?.data?.id || sub.body?.data?.[0]?.task_id || sub.body?.data?.task_id;
    if (!sub.ok || typeof taskId !== 'string') throw new Error(`submit failed (HTTP ${sub.status})`);
    const t0 = Date.now();
    while (Date.now() - t0 < 6 * 60_000) {
      await sleep(5000);
      const q = await call(key, `/tasks/${encodeURIComponent(taskId)}`);
      const d = q.body?.data;
      if (d?.status === 'failed') throw new Error('provider generation failed');
      if (d?.status !== 'completed') continue;
      const url = d?.result?.images?.[0]?.url?.[0];
      if (typeof url !== 'string' || !url.startsWith('https:')) throw new Error('no image in result');
      const img = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!img.ok) throw new Error(`download failed (HTTP ${img.status})`);
      const file = `${n}.png`;
      writeFileSync(path.join(dir, file), Buffer.from(await img.arrayBuffer()));
      const c = Number(d?.cost);
      return { file, costUsd: Number.isFinite(c) && c >= 0 ? c : null };
    }
    throw new Error('timed out after 6 min');
  }

  const queue = [...todo];
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length && !stop) {
      const s = await spent();
      if (s + (running + 1) * maxCost > plan.budgetUsd) {
        stop = `budget: spent $${s.toFixed(3)}, next image would exceed $${plan.budgetUsd}`;
        break;
      }
      const job = queue.shift();
      if (!job) break;
      running++;
      try {
        const r = await runOne(job.n, job.it);
        state.done[job.n] = r;
        delete state.failed[job.n];
        if (r.costUsd) maxCost = Math.max(maxCost, r.costUsd);
        failStreak = 0;
        console.log(`ok   ${job.n} ${job.it.type} cost=${r.costUsd ?? '?'}`);
      } catch (e) {
        state.failed[job.n] = (e as Error).message;
        failStreak++;
        console.log(`fail ${job.n} ${(e as Error).message}`);
        if (failStreak >= 3) stop = '3 failures in a row';
      } finally {
        running--;
        save();
      }
    }
  });
  await Promise.all(workers);

  const total = await spent();
  const doneNs = Object.keys(state.done).sort();
  const manifest = {
    batch: plan.batch,
    model: plan.model,
    costPerImageUsd: doneNs.length ? Number((total / doneNs.length).toFixed(4)) : 0,
    items: doneNs.map((n) => {
      const it = plan.items[Number(n) - 1];
      return { ...it, file: state.done[n].file };
    }),
  };
  writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`done ${doneNs.length}/${plan.items.length}, failed ${Object.keys(state.failed).length}, spent $${total.toFixed(3)} (balance delta)${stop ? ' — stopped: ' + stop : ''}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error('error:', (e as Error).message);
    process.exit(1);
  }
);
