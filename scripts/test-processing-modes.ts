/** Isolated owner-approved benchmark. Never imports live generation/billing services. */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';
import sharp from 'sharp';
import { buildPrompt, toolConfigs } from '../src/config/apparel';

const source = process.env.MODE_TEST_SOURCE || process.cwd();
config({ path: path.join(source, '.env.development'), quiet: true });
const key = process.env.APIMART_API_KEY;

const dir = path.resolve('docs/mode-test');
mkdirSync(dir, { recursive: true });
const ledger = path.join(dir, 'costs.jsonl');
type Row = {
  id: string;
  mode: string;
  taskId?: string;
  status: string;
  cost?: number;
  seconds?: number;
  reserved: number;
};
const modes = [
  {
    name: 'basic',
    reserve: 0.02,
    model: 'gpt-image-2.5-ext',
    version: 'sunburst',
    resolution: '1K',
  },
  {
    name: 'standard',
    reserve: 0.025,
    model: 'gpt-image-2.5-ext',
    version: 'sunburst',
    resolution: '2K',
  },
  {
    name: 'advanced',
    reserve: 0.08,
    model: 'gpt-image-2.5-sunburst',
    quality: 'high',
    resolution: '1k',
  },
];
const rows = (): Row[] =>
  existsSync(ledger)
    ? readFileSync(ledger, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((s) => JSON.parse(s))
    : [];
const log = (r: Row) => appendFileSync(ledger, JSON.stringify(r) + '\n');
async function api(endpoint: string, init: RequestInit = {}) {
  const r = await fetch('https://api.apimart.ai/v1' + endpoint, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, ...init.headers },
    signal: AbortSignal.timeout(60000),
  });
  const j = await r.json();
  if (!r.ok || (j.code && j.code !== 200))
    throw new Error(`APIMart HTTP ${r.status} code ${j.code || ''}`);
  return j;
}
async function run() {
  if (!process.argv.includes('--run')) {
    console.log(
      'Dry run: 18 requests, $0.60 cumulative cap. Pass --run to submit.'
    );
    return;
  }
  if (!key) throw new Error('APIMART_API_KEY missing');
  for (let i = 1; i <= 6; i++) {
    const id = `p${i}`;
    const original = readFileSync(
      path.join(source, '.examples-cache', `${id}-input.jpg`)
    );
    await sharp(original)
      .resize(512, 512, { fit: 'inside' })
      .webp({ quality: 78 })
      .toFile(path.join(dir, `${id}-input.webp`));
    let url: string | undefined;
    for (const mode of modes) {
      const all = rows();
      const latest = new Map(all.map((r) => [`${r.id}:${r.mode}`, r]));
      const old = latest.get(`${id}:${mode.name}`);
      if (
        old?.status === 'completed' &&
        existsSync(path.join(dir, `${id}-${mode.name}-texture.webp`)) &&
        existsSync(
          path.resolve('.examples-cache/mode-test', `${id}-${mode.name}.png`)
        )
      )
        continue;
      const spent = [...latest.values()].reduce(
        (s, r) => s + (r.cost ?? r.reserved),
        0
      );
      if (!old && spent + mode.reserve > 0.6 + 1e-9)
        throw new Error(`Budget stop at $${spent.toFixed(6)}`);
      if (old && !['submitted', 'completed'].includes(old.status))
        throw new Error(
          'Uncertain prior request: reconcile ledger before further paid calls'
        );
      if (old && !old.taskId)
        throw new Error('Prior task has no ID; reconcile before retry');
      let taskId = old?.taskId;
      const start = Date.now();
      if (!taskId) {
        if (!url) {
          const form = new FormData();
          form.append(
            'file',
            new Blob([original], { type: 'image/jpeg' }),
            `${id}.jpg`
          );
          const uploaded = await api('/uploads/images', {
            method: 'POST',
            body: form,
          });
          url = uploaded.url || uploaded.data?.url;
          if (!url) throw new Error('No upload URL');
        }
        // Reserve BEFORE submission: a lost POST response must never trigger a duplicate.
        log({
          id,
          mode: mode.name,
          status: 'uncertain',
          reserved: mode.reserve,
        });
        const { name, reserve, ...params } = mode;
        const j = await api('/images/generations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...params,
            prompt: buildPrompt('ghost', toolConfigs.ghost.defaults),
            image_urls: [url],
            size: '1:1',
            n: 1,
          }),
        });
        taskId = j.data?.[0]?.task_id || j.data?.id;
        if (!taskId)
          throw new Error('No task ID; reconcile provider before retry');
        log({ id, mode: name, taskId, status: 'submitted', reserved: reserve });
      }
      let data: any;
      for (let poll = 0; poll < 180; poll++) {
        data = (await api(`/tasks/${taskId}`)).data;
        if (['completed', 'failed'].includes(data?.status)) break;
        await new Promise((resolve) => setTimeout(resolve, 10000));
      }
      const rawCost = data?.cost;
      if (
        rawCost === null ||
        rawCost === undefined ||
        !Number.isFinite(Number(rawCost)) ||
        Number(rawCost) < 0
      )
        throw new Error(
          'Missing provider cost; stop rather than estimate spending'
        );
      const cost = Number(rawCost);
      if (old?.status !== 'completed')
        log({
          id,
          mode: mode.name,
          taskId,
          status: data.status,
          reserved: mode.reserve,
          cost,
          seconds: (Date.now() - start) / 1000,
        });
      console.log(
        JSON.stringify({ id, mode: mode.name, status: data.status, cost })
      );
      if (data.status !== 'completed')
        throw new Error('Task failed; stopped for review');
      const outputUrl = data.result?.images?.[0]?.url?.[0];
      if (!outputUrl) throw new Error('Completed task has no image URL');
      const response = await fetch(outputUrl, {
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok) throw new Error('Result download failed');
      const image = Buffer.from(await response.arrayBuffer());
      const cache = path.resolve('.examples-cache/mode-test');
      mkdirSync(cache, { recursive: true });
      writeFileSync(path.join(cache, `${id}-${mode.name}.png`), image);
      await sharp(image)
        .resize(512, 512, { fit: 'contain', background: '#ffffff' })
        .webp({ quality: 82 })
        .toFile(path.join(dir, `${id}-${mode.name}.webp`));
      const meta = await sharp(image).metadata();
      for (const [part, top] of [
        ['neck', 0.015],
        ['texture', 0.4],
      ] as const) {
        const side = Math.floor(Math.min(meta.width!, meta.height!) * 0.28);
        await sharp(image)
          .extract({
            left: Math.floor((meta.width! - side) / 2),
            top: Math.floor(meta.height! * top),
            width: side,
            height: side,
          })
          .resize(384, 384)
          .webp({ quality: 86 })
          .toFile(path.join(dir, `${id}-${mode.name}-${part}.webp`));
      }
      if (cost > mode.reserve)
        throw new Error('Actual cost exceeded reserve; stop and reconcile');
    }
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
