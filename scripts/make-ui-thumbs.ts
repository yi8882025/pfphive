/** Own APIMart UI illustrations. Run from this worktree with pnpm exec tsx scripts/make-ui-thumbs.ts. */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import sharp from 'sharp';

dotenv.config({
  path: process.env.APPAREL_ENV_FILE || '.env.development',
  quiet: true,
});
const key = process.env.APIMART_API_KEY;
if (!key) throw new Error('APIMART_API_KEY required');
const cache = '.examples-cache';
const out = 'public/ui';
mkdirSync(cache, { recursive: true });
mkdirSync(out, { recursive: true });
const log = path.join(cache, 'log.jsonl');
const prior = existsSync(log)
  ? readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
      .filter((row) => row.run === 'ui-thumbs')
  : [];
const tasks = new Map<string, (typeof prior)[number]>();
for (const row of prior) tasks.set(row.name, row);
let reserved = [...tasks.values()].reduce(
  (sum, row) => sum + (row.step === 'completed' ? row.costUsd : 0.0085),
  0
);
const scenes = [
  ['main', 'One neutral beige T-shirt, front product photograph', 160],
  [
    'collar',
    'Close-up of the inside collar of the beige T-shirt, with one completely blank small fabric neck label',
    160,
  ],
  ['angle', 'Back of the same beige T-shirt, product photograph', 160],
  ['single', 'One beige T-shirt, isolated product photograph', 160],
  [
    'batch',
    'A small neat group of four garments: beige T-shirt, grey shirt, cream sweater and neutral trousers',
    160,
  ],
  [
    'view-front',
    'Same beige T-shirt on an invisible mannequin, straight front view',
    48,
  ],
  [
    'view-angle',
    'Same beige T-shirt on an invisible mannequin, three-quarter 45 degree view',
    48,
  ],
] as const;
async function api(url: string, body?: unknown) {
  const response = await fetch(`https://api.apimart.ai/v1${url}`, {
    signal: AbortSignal.timeout(30000),
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error(`APIMart HTTP ${response.status}`);
  return response.json();
}
async function main() {
  for (const [name, scene, size] of scenes) {
    if (existsSync(`${out}/${name}.webp`)) continue;
    const previous = tasks.get(name);
    if (previous && !previous.taskId)
      throw new Error(
        `Uncertain previous POST for ${name}; inspect provider account before continuing`
      );
    if (!previous && reserved + 0.0085 > 0.15)
      throw new Error('UI budget exhausted');
    if (!previous) reserved += 0.0085;
    const prompt = `${scene}. Consistent minimal studio style, soft lighting, plain light background, centered garment filling the frame. Absolutely no text, no lettering, no logo, no branding. Photorealistic.`;
    if (!previous)
      appendFileSync(
        log,
        JSON.stringify({
          at: new Date().toISOString(),
          run: 'ui-thumbs',
          name,
          step: 'uncertain',
          reservedUsd: 0.0085,
        }) + '\n'
      );
    const started = previous
      ? null
      : await api('/images/generations', {
          model: 'gpt-image-2.5-ext',
          version: 'sunburst',
          resolution: '1K',
          size: '1:1',
          n: 1,
          prompt,
        });
    const taskId =
      previous?.taskId || started?.data?.[0]?.task_id || started?.data?.id;
    if (!taskId) throw new Error('Missing task id');
    if (!previous)
      appendFileSync(
        log,
        JSON.stringify({
          at: new Date().toISOString(),
          run: 'ui-thumbs',
          name,
          taskId,
          step: 'started',
          reservedUsd: 0.0085,
        }) + '\n'
      );
    let completed = false;
    for (let attempt = 0; attempt < 150; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 4000));
      const { data } = await api(`/tasks/${encodeURIComponent(taskId)}`);
      if (data?.status === 'failed')
        throw new Error(`Generation failed: ${name}`);
      if (data?.status !== 'completed') continue;
      if (data.cost === null || data.cost === undefined || data.cost === '')
        throw new Error('Missing actual cost; stop spending');
      const costUsd = Number(data.cost);
      if (!Number.isFinite(costUsd))
        throw new Error('Missing actual cost; stop spending');
      if (previous?.step !== 'completed')
        appendFileSync(
          log,
          JSON.stringify({
            at: new Date().toISOString(),
            run: 'ui-thumbs',
            name,
            taskId,
            step: 'completed',
            costUsd,
            prompt,
          }) + '\n'
        );
      reserved +=
        costUsd - (previous?.step === 'completed' ? previous.costUsd : 0.0085);
      const imageUrl = data.result?.images?.[0]?.url?.[0];
      const response = await fetch(imageUrl, {
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error('Image download failed');
      const original = Buffer.from(await response.arrayBuffer());
      writeFileSync(`${cache}/ui-${name}.png`, original);
      const webp = await sharp(original)
        .resize(size, size, { fit: 'cover' })
        .webp({ quality: 80 })
        .toBuffer();
      if (webp.length > 20 * 1024) throw new Error('Thumbnail over 20KB');
      writeFileSync(`${out}/${name}.webp`, webp);
      console.log(`${name}: $${costUsd}, ${webp.length} bytes`);
      completed = true;
      break;
    }
    if (!completed) throw new Error('Timed out; inspect task before rerunning');
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
