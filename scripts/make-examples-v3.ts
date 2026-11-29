/** V3 only. Explicit paid authorization: CASES_V3_APPROVED=2026-11-06.
 * Usage: tsx --env-file=<private APIMart env> scripts/make-examples-v3.ts [V1 ...]
 * Fixed originals; one result per invocation, max 3 only via --retry=Vn.
 * Durable pre-POST ledger, no blind resubmission, stop on unknown cost / $0.90.
 * Reuses production prompt, Standard request and post-processing without edits.
 */
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
  fsyncSync,
  writeSync,
  unlinkSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import {
  buildPrompt,
  models,
  processingModes,
  parseSettings,
  APIMART_BASE_URL,
} from '../src/config/apparel';
import {
  startImageEdit,
  getImageEdit,
  processResult,
} from '../src/shared/services/apparel';

const scene =
  'An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.';
export const samples = [
  {
    id: 'V1',
    inputType: 'hanger',
    category: 'hoodie',
    garment: 'Sage pullover hoodie',
    prompt:
      'A sage green cotton pullover hoodie with hood, two cream drawstrings, kangaroo pocket and ribbed cuffs on a wooden hanger on a plain light wall, front view.',
  },
  {
    id: 'V2',
    inputType: 'hanger',
    category: 'button-down-shirt',
    garment: 'White cotton shirt',
    prompt:
      'A white cotton long-sleeve button-down shirt with pointed collar, six visible white front buttons and one chest pocket, on a white plastic hanger against a white wall, front view. Low contrast white on white.',
  },
  {
    id: 'V3',
    inputType: 'flatlay',
    category: 'jeans',
    garment: 'Straight-leg blue jeans',
    prompt:
      'Mid-blue straight-leg jeans with front scoop pockets, a coin pocket, brass waist button, belt loops and slight wash fading, laid flat on pale cotton cloth, front side up. Entire legs visible, photographed from above.',
  },
  {
    id: 'V4',
    inputType: 'flatlay',
    category: 't-shirt',
    garment: 'Geometric-print T-shirt',
    prompt:
      'An ivory short-sleeve crew-neck cotton T-shirt laid flat on pale gray cloth, photographed from above. A large crisp chest print of exactly three separate shapes: one burnt-orange circle, one navy blue triangle, one mustard yellow rectangle, arranged horizontally. No letters. The print clearly visible.',
  },
  {
    id: 'V5',
    inputType: 'mannequin',
    category: 'knit-sweater',
    garment: 'Cable-knit sweater',
    prompt:
      'A cream cable-knit wool sweater with crew neck, distinct vertical braided cables and ribbed cuffs and hem, on a gray headless mannequin torso on a narrow metal stand, front view. Knit texture clearly visible.',
  },
  {
    id: 'V6',
    inputType: 'mannequin',
    category: 'dress',
    garment: 'Terracotta belted dress',
    prompt:
      'A terracotta linen sleeveless midi dress with V neckline, fabric tie belt and gathered skirt, on a white headless dress form with narrow stand, front view. The entire dress and support visible.',
  },
  {
    id: 'V7',
    inputType: 'hanger',
    category: 'silk-blouse',
    garment: 'Sheer lace blouse',
    prompt:
      'A delicate ivory semi-transparent floral lace long-sleeve blouse with scalloped round neckline and scalloped hem, no lining, hanging on a wooden hanger against a light gray wall, front view. The hanger and wall are visible through the fine open lace. A deliberately difficult translucent garment.',
  },
  {
    id: 'V8',
    inputType: 'flatlay',
    category: 'skirt',
    garment: 'Pleated burgundy skirt',
    prompt:
      'A burgundy knee-length accordion-pleated skirt with plain waistband, laid flat on pale cotton cloth, front side up, photographed directly from above. Uneven natural folds and fine pleats clearly visible.',
  },
] as const;
const cache = '.examples-cache/v3';
mkdirSync(cache, { recursive: true });
const ledgerPath = `${cache}/calls.json`;
type Call = {
  id: string;
  step: string;
  attempt: number;
  prompt: string;
  settings: any;
  model: string;
  version: string;
  resolution: string;
  inputSha256?: string;
  state: string;
  taskId?: string;
  costUsd?: number | null;
  imageUrl?: string;
  at: string;
  file?: string;
  error?: string;
};
const calls: Call[] = existsSync(ledgerPath)
  ? JSON.parse(readFileSync(ledgerPath, 'utf8'))
  : [];
function save() {
  const fd = openSync(ledgerPath, 'w');
  try {
    writeSync(fd, JSON.stringify(calls, null, 2));
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}
export function checkBudget(entries: Pick<Call, 'costUsd'>[] = calls) {
  if (
    entries.some(
      (c) => c.costUsd == null || !Number.isFinite(c.costUsd) || c.costUsd < 0
    )
  )
    throw Error('Unresolved call/cost: resume it before any new paid request.');
  const total = entries.reduce((n, c) => n + c.costUsd!, 0);
  if (total >= 0.9 || total + 0.1 > 1)
    throw Error('Budget stop; user instruction required.');
  return total;
}
async function bytes(url: string) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(90_000) });
      if (!r.ok) throw Error(`Download HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      appendFileSync(
        `${cache}/events.jsonl`,
        JSON.stringify({
          at: new Date().toISOString(),
          event: 'download-retry',
          attempt,
          message: e instanceof Error ? e.message : 'download failed',
        }) + '\n'
      );
      if (attempt === 3) throw e;
    }
  }
  throw Error('Download exhausted');
}
async function finish(c: Call) {
  if (!c.taskId)
    throw Error('Unknown submission; never resubmit automatically.');
  if (c.state === 'submitted') {
    const until = Date.now() + 12 * 60 * 1000;
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, 5000));
      const s = await getImageEdit(process.env.APIMART_API_KEY!, c.taskId);
      if (s.status === 'pending') continue;
      c.costUsd = s.costUsd;
      c.state = s.status;
      if (s.status === 'failed') c.error = s.reason;
      else c.imageUrl = s.imageUrl;
      save();
      console.log(
        JSON.stringify({
          id: c.id,
          step: c.step,
          attempt: c.attempt,
          state: c.state,
          costUsd: c.costUsd,
        })
      );
      break;
    }
  }
  if (c.state === 'submitted')
    throw Error('Polling timeout; resume same task.');
  if (c.costUsd == null) throw Error('Missing provider cost; stop.');
  if (c.state === 'failed')
    throw Error('Provider failed; persisted, explicit retry required.');
  if (c.file) return;
  const rawFile = `${cache}/${c.id}-${c.step}-${c.attempt}-provider.bin`;
  const raw = existsSync(rawFile)
    ? readFileSync(rawFile)
    : await bytes(c.imageUrl!);
  writeFileSync(rawFile, raw);
  const body =
    c.step === 'input'
      ? await sharp(raw)
          .rotate()
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 95 })
          .toBuffer()
      : (
          await processResult(
            `data:application/octet-stream;base64,${raw.toString('base64')}`,
            c.settings
          )
        ).body;
  const meta = await sharp(body).metadata();
  if (c.step === 'input' && Math.min(meta.width!, meta.height!) < 800)
    throw Error('Input short edge below 800px');
  c.file = `${cache}/${c.id}-${c.step}-${c.attempt}.jpg`;
  writeFileSync(c.file, body);
  save();
}
async function run() {
  if (
    process.env.CASES_V3_APPROVED !== '2026-11-06' ||
    !process.env.APIMART_API_KEY
  )
    throw Error('Explicit approval and private API key required');
  for (const pending of calls.filter(
    (c) => c.state !== 'failed' && c.state !== 'not-sent' && !c.file
  ))
    await finish(pending);
  const ids = process.argv.slice(2).filter((s) => /^V[1-8]$/.test(s));
  for (const s of samples.filter((s) => !ids.length || ids.includes(s.id))) {
    for (const step of ['input', 'ghost']) {
      const previous = calls.filter(
        (c) => c.id === s.id && c.step === step && c.state !== 'not-sent'
      );
      const retry =
        step === 'ghost' && process.argv.includes(`--retry=${s.id}`);
      if (previous.length && !retry) continue;
      if (previous.length >= (step === 'input' ? 1 : 3))
        throw Error('Attempt cap');
      const input = calls.find(
        (c) => c.id === s.id && c.step === 'input' && c.file
      );
      if (step === 'ghost' && !input) throw Error('No frozen original');
      const settings = parseSettings('ghost', {
        inputType: s.inputType,
        view: 'front',
        background: 'white',
        aspectRatio: '1:1',
        padding: 'standard',
      })!;
      const model = step === 'input' ? models.edit : processingModes.standard;
      const prompt =
        step === 'input'
          ? `${s.prompt} ${scene}`
          : buildPrompt('ghost', settings);
      const photo = input?.file ? readFileSync(input.file) : undefined;
      const total = checkBudget();
      const c: Call = {
        id: s.id,
        step,
        attempt: previous.length + 1,
        prompt,
        settings: step === 'input' ? { aspectRatio: '1:1' } : settings,
        model: model.model,
        version: model.version,
        resolution: model.resolution,
        inputSha256:
          step === 'ghost'
            ? createHash('sha256').update(photo!).digest('hex')
            : undefined,
        state: 'submitting',
        at: new Date().toISOString(),
      };
      calls.push(c);
      save();
      console.log(
        JSON.stringify({
          starting: s.id,
          step,
          attempt: c.attempt,
          totalBeforeUsd: total,
        })
      );
      if (step === 'input') {
        const r = await fetch(`${APIMART_BASE_URL}/images/generations`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.APIMART_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: model.model,
            version: model.version,
            prompt,
            size: '1:1',
            resolution: model.resolution,
            n: 1,
          }),
          signal: AbortSignal.timeout(30000),
        });
        const d = await r.json();
        c.taskId = d?.data?.[0]?.task_id || d?.data?.id;
        if (!c.taskId)
          throw Error(
            `Submission HTTP ${r.status}, no task ID; manual reconciliation required`
          );
      } else
        c.taskId = await startImageEdit(
          process.env.APIMART_API_KEY!,
          prompt,
          [`data:image/jpeg;base64,${photo!.toString('base64')}`],
          settings.aspectRatio,
          'standard'
        );
      c.state = 'submitted';
      save();
      await finish(c);
    }
  }
  console.log(JSON.stringify({ totalUsd: checkBudget(), calls: calls.length }));
}
async function main() {
  let locked = false;
  try {
    const fd = openSync(`${cache}/lock`, 'wx');
    closeSync(fd);
    locked = true;
    await run();
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Generation stopped';
    appendFileSync(
      `${cache}/events.jsonl`,
      JSON.stringify({
        at: new Date().toISOString(),
        event: 'run-error',
        message: message.replace(/https?:\/\/\S+/g, '[url omitted]'),
      }) + '\n'
    );
    console.error(message);
    process.exitCode = 1;
  } finally {
    if (locked) unlinkSync(`${cache}/lock`);
  }
}
if (require.main === module) void main();
