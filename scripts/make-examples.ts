/**
 * Build the before/after example images in public/examples/.
 *
 * The "before" photos are AI-generated sample garments (we had no shot
 * stock yet), so the site labels them as samples. The "after" images are
 * the untouched output of the live pipeline: the same prompt builder, the
 * same model (GPT Image 2.5 on APIMart) and the same post-processing as
 * /api/apparel/*.
 *
 * Usage (APIMART_API_KEY in .env.development, never committed):
 *   ./node_modules/.bin/tsx --env-file=.env.development \
 *     scripts/make-examples.ts [G1 F2 ...]
 *
 * Existing files are skipped; delete an "after" file to remake it from the
 * same "before" photo. Prints the
 * width/height to paste into src/config/apparel-examples.ts.
 *
 * Same-garment cases P1–P6: one fixed input photo per garment, run through
 * both tools, so the ghost mannequin and the flat lay show the very same
 * piece. The input is generated once and always reused. Each run adds one
 * attempt per tool that has no picked result yet (at most 3, so a result
 * shown on the site is the best of up to 3 tries, and the site says so);
 * after checking the attempts against the input, publish one with
 *   ... make-examples.ts pick P1 ghost 2
 * They only run when named:
 *   ... make-examples.ts P1        (first run: 3 calls, about $0.03)
 * Category sets C1–C8 add front, 45° (except jeans), and white flat lay
 * from eight fixed sample originals. Explicit C arguments only. Their
 * paid calls persist task IDs/costs, stop unknown submissions, and enforce
 * a cumulative $0.35 budget; `category-status` reads the ledger, while
 * `category-pick C1 angle 1` publishes an inspected unmodified result.
 *
 * Examples v2: `v2-plan` and `v2-status` are offline; `v2-generate D1 input`
 * makes a single explicitly named image, then `v2-pick D1 input 1` freezes
 * the inspected input. `v2-generate D1 flatlay` uses the unchanged live
 * prompt/pipeline; `v2-generate M1 standard` reuses the picked D1 flat lay's
 * input, prompt and settings at 2K. This run has a separate $4.00 hard cap.
 * Set EXAMPLES_V2_PAID_APPROVED=2026-10-03 only after the owner's approval.
 * Retries require a changed prompt and EXAMPLES_V2_RETRY_REASON, max 3.
 * Second batch: v2-plan-batch2 previews D13–D20 and M5–M12. Primary
 * results use standard 2K; each matched basic request uses the picked
 * standard prompt/settings/input at 1K. The $1.50 batch cap and $4 total
 * share the first batch ledger and request lock. Explicit batch approval:
 * EXAMPLES_V2_BATCH2_PAID_APPROVED=2026-10-03.
 * EXAMPLES_CACHE_DIR may put all full-size files and the ledger outside Git.
 *
 * Full-size files and a log of every paid call (model, prompt, settings,
 * cost) go to .examples-cache/ (git-ignored); public/examples/ gets the
 * 1024 px web copies p1-input.jpg, p1-ghost.jpg, p1-flatlay.jpg.
 */
import {
  appendFileSync,
  closeSync,
  fsyncSync,
  openSync,
  unlinkSync,
  writeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import sharp from 'sharp';

import {
  ApparelSettings,
  ApparelTool,
  InputType,
  buildPrompt,
  models,
  parseSettings,
  processingModes,
} from '@/config/apparel';
import {
  getImageEdit,
  processResult,
  startImageEdit,
} from '@/shared/services/apparel';

const apiKey = process.env.APIMART_API_KEY || '';
const outDir = path.join(process.cwd(), 'public/examples');
const cacheDir = path.resolve(
  process.env.EXAMPLES_CACHE_DIR || '.examples-cache'
);
// web size for the example grid; the pipeline itself outputs 2048 px
const WEB_EDGE = 1024;

const SCENE =
  'A realistic smartphone photo taken at home by a small online clothing seller, not a studio shot. Soft daylight from a window, slightly imperfect framing, the whole garment in frame with a little space around it, plain light background. No text, no logos other than the garment print, no watermark.';

interface Case {
  id: string;
  tool: ApparelTool;
  settings: Partial<ApparelSettings>;
  before: string;
  // a close-up of the inside of the collar, made by editing the "before"
  // photo so it shows the very same garment; sent like a seller's extra
  // photo and shown as an inset on the "before" image
  collar?: string;
}

const cases: Case[] = [
  {
    id: 'G1',
    tool: 'ghost',
    settings: { inputType: 'mannequin' },
    before:
      'A plain navy blue crew neck cotton T-shirt worn by a white female mannequin torso on a metal stand, front view, in front of a light gray wall.',
  },
  {
    id: 'G2',
    tool: 'ghost',
    settings: { inputType: 'mannequin' },
    before:
      'A light blue oxford button-down shirt with a pointed collar, buttoned up, on a white male mannequin torso, front view, in front of a white wall.',
  },
  {
    id: 'G3',
    tool: 'ghost',
    settings: { inputType: 'mannequin' },
    before:
      'An olive green pullover hoodie with the hood down and a kangaroo pocket, on a white mannequin torso, front view, in front of a beige wall.',
  },
  {
    id: 'G4',
    tool: 'ghost',
    settings: { inputType: 'hanger' },
    before:
      'A short-sleeve midi dress with a small blue and white floral print, on a wooden hanger hooked over a plain white door, front view.',
  },
  {
    id: 'G5',
    tool: 'ghost',
    settings: { inputType: 'hanger' },
    before:
      'A khaki cotton utility jacket with chest pockets, buttoned, on a black plastic hanger hanging from a hook on a light gray wall, front view.',
  },
  {
    id: 'G6',
    tool: 'ghost',
    settings: { inputType: 'flatlay' },
    before:
      'A white cotton T-shirt with a simple orange sun graphic printed on the chest, laid flat and smooth on a light gray bed sheet, photographed from directly above.',
  },
  {
    id: 'G7',
    tool: 'ghost',
    settings: { inputType: 'flatlay' },
    before:
      'A cream cable-knit wool sweater laid flat and symmetrical on a light wooden floor, sleeves straight, photographed from directly above.',
  },
  {
    id: 'G8',
    tool: 'ghost',
    settings: { inputType: 'mannequin', view: 'back' },
    before:
      'The back of a plain black cotton T-shirt on a white mannequin torso, back view seen from behind, in front of a white wall.',
  },
  {
    id: 'G9',
    tool: 'ghost',
    settings: { inputType: 'mannequin', view: 'angle' },
    before:
      'A mid-blue denim trucker jacket with silver buttons, two chest flap pockets and pointed collar, buttoned, on a white male mannequin torso on a metal stand, front view, in front of a light gray wall.',
  },
  {
    id: 'G10',
    tool: 'ghost',
    settings: { inputType: 'mannequin' },
    before:
      'A plain heather gray crew neck cotton T-shirt with no print, on a white mannequin torso on a metal stand, front view, in front of a white wall.',
    collar:
      'A close-up photo of the inside of the back neck of this same T-shirt, taken off the mannequin and held open by hand from above: the inner back neck with its neck tape and a small black woven label sewn at the center that shows only the size M in white. Soft daylight, the same fabric and color.',
  },
  {
    id: 'F1',
    tool: 'flatlay',
    settings: { inputType: 'mannequin', background: 'white' },
    before:
      'A mustard yellow T-shirt with a small white wave graphic on the chest, on a white mannequin torso, front view, in front of a light wall.',
  },
  {
    id: 'F2',
    tool: 'flatlay',
    settings: { inputType: 'mannequin', background: 'lightgray' },
    before:
      'A rust-colored linen sleeveless maxi dress on a white dress form on a stand, front view, full length visible, in front of a white wall.',
  },
  {
    id: 'F3',
    tool: 'flatlay',
    settings: { inputType: 'hanger', background: 'white' },
    before:
      'A white and blue vertical striped long-sleeve cotton shirt on a wooden hanger hanging on a white door, front view.',
  },
  {
    id: 'F4',
    tool: 'flatlay',
    settings: { inputType: 'hanger', background: 'wood' },
    before:
      'A pair of mid-blue straight-leg jeans hanging from a clip hanger by the waistband against a plain white wall, front view, full length visible.',
  },
  {
    id: 'F5',
    tool: 'flatlay',
    settings: { inputType: 'worn', background: 'white' },
    before:
      'A person wearing a heather gray pullover hoodie and dark jeans, standing straight, arms relaxed at the sides, photo cropped at the chin so no face is visible, front view, in front of a white wall.',
  },
  {
    id: 'F6',
    tool: 'flatlay',
    settings: { inputType: 'mannequin', background: 'linen' },
    before:
      'A sage green T-shirt with a small white botanical line drawing printed on the chest, on a white mannequin torso, front view, in front of a light wall.',
  },
  {
    id: 'F7',
    tool: 'flatlay',
    settings: { inputType: 'worn', background: 'white' },
    before:
      'An adult wearing a navy and white striped long-sleeve cotton T-shirt and beige chino trousers, standing straight, arms relaxed at the sides, framed from the shoulders to the knees so no face is visible, front view, in front of a white wall.',
  },
];

// same-garment cases: a mannequin or hanger shot, the inputs both tools take
interface Pair {
  id: string;
  inputType: 'mannequin' | 'hanger';
  input: string;
}

// one look for every input so the set reads as one catalogue
const PAIR_SCENE =
  'A clean, realistic photo taken by a small online clothing seller: soft even daylight, a plain light gray wall, the whole garment and its support in frame with space around it, centered, front view. No person, no props, no text, no logo, no watermark.';

const pairs: Pair[] = [
  {
    id: 'P1',
    inputType: 'mannequin',
    input:
      'A navy blue short-sleeve cotton pique polo shirt with a ribbed collar and a three-button placket, the top button open, on a white female mannequin torso on a metal stand.',
  },
  {
    id: 'P2',
    inputType: 'mannequin',
    input:
      'A plain charcoal gray crew neck cotton T-shirt with no print, on a white mannequin torso on a metal stand.',
  },
  {
    id: 'P3',
    inputType: 'hanger',
    input:
      'An off-white long-sleeve cotton oxford shirt with a pointed collar, a buttoned front placket and one chest pocket, on a light wooden hanger hooked on the wall.',
  },
  {
    id: 'P4',
    inputType: 'mannequin',
    input:
      'A navy blue short-sleeve midi dress with a round neck and a gathered waist, on a white dress form on a metal stand, the full length of the dress visible.',
  },
  {
    id: 'P5',
    inputType: 'hanger',
    input:
      'A cream cotton twill chore jacket with a point collar, four front buttons and two patch pockets at the hips, buttoned, on a light wooden hanger hooked on the wall.',
  },
  {
    id: 'P6',
    inputType: 'mannequin',
    input:
      'A soft pastel pink crew neck knit sweater with ribbed cuffs and hem and a visible knit texture, on a white mannequin torso on a metal stand.',
  },
];

// the settings the site defaults to, on white, for every pair result
const pairSettings = (tool: ApparelTool, inputType: Pair['inputType']) =>
  parseSettings(tool, {
    inputType,
    background: 'white',
    aspectRatio: '1:1',
    padding: 'standard',
  });

let spentUsd = 0;

function logCall(entry: Record<string, unknown>) {
  const fd = openSync(path.join(cacheDir, 'log.jsonl'), 'a');
  try {
    writeSync(
      fd,
      JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n'
    );
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

async function webCopy(input: Buffer, file: string) {
  const out = await sharp(input)
    .flatten({ background: '#ffffff' })
    .resize({ width: WEB_EDGE, height: WEB_EDGE, fit: 'inside' })
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  writeFileSync(path.join(outDir, file), out.data);
  return `${out.info.width}x${out.info.height}`;
}

async function makePair(p: Pair) {
  const key = p.id.toLowerCase();

  // 1. the fixed input photo: generated once, then always reused
  const inputPath = path.join(cacheDir, `${key}-input.jpg`);
  if (!existsSync(inputPath)) {
    const prompt = `${p.input} ${PAIR_SCENE}`;
    const { url, costUsd } = await textToImage(prompt);
    logCall({
      id: p.id,
      step: 'input',
      model: models.edit.model,
      prompt,
      costUsd,
    });
    // normalised like /api/apparel/upload
    const normalised = await sharp(await download(url))
      .rotate()
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 95 })
      .toBuffer();
    writeFileSync(inputPath, normalised);
  }
  const upload = readFileSync(inputPath);
  console.log(`${p.id} input: ${await webCopy(upload, `${key}-input.jpg`)}`);

  // 2. the same input through each tool, sent like /api/apparel/generate.
  // A result is only published once it is picked (see pickPair): each run
  // adds one attempt for every tool that has no picked result yet, up to
  // MAX_ATTEMPTS, so we can choose one whose details match the input.
  for (const tool of ['ghost', 'flatlay'] as ApparelTool[]) {
    const pickedPath = path.join(cacheDir, `${key}-${tool}.png`);
    if (existsSync(pickedPath)) {
      const size = await webCopy(
        readFileSync(pickedPath),
        `${key}-${tool}.jpg`
      );
      console.log(`${p.id} ${tool}: picked, ${size}`);
      continue;
    }
    const attempt = attemptsOf(key, tool).length + 1;
    if (attempt > MAX_ATTEMPTS) {
      console.log(
        `${p.id} ${tool}: ${MAX_ATTEMPTS} attempts used, none picked`
      );
      continue;
    }
    const settings = pairSettings(tool, p.inputType);
    if (!settings) throw new Error(`${p.id} ${tool}: invalid settings`);
    const prompt = buildPrompt(tool, settings);
    try {
      const { url: resultUrl, costUsd } = await edit(prompt, upload, settings);
      logCall({
        id: p.id,
        step: tool,
        attempt,
        model: models.edit.model,
        prompt,
        settings,
        costUsd,
      });
      // 3. the live post-processing, untouched (2048 px)
      const processed = await processResult(resultUrl, settings);
      writeFileSync(
        path.join(cacheDir, `${key}-${tool}-try${attempt}.png`),
        processed.body
      );
      console.log(
        `${p.id} ${tool}: attempt ${attempt} saved; check it, then pick it or run again`
      );
    } catch (e: any) {
      // keep going: the other tool's result is still worth having
      console.error(`${p.id} ${tool}: ${e.message}`);
    }
  }
}

const MAX_ATTEMPTS = 3;

function attemptsOf(key: string, tool: ApparelTool) {
  const pattern = new RegExp(`^${key}-${tool}-try(\\d+)\\.png$`);
  return readdirSync(cacheDir).filter((f) => pattern.test(f));
}

// publish one attempt: `make-examples.ts pick P1 ghost 2`
async function pickPair(id: string, tool: ApparelTool, attempt: string) {
  const key = id.toLowerCase();
  const from = path.join(cacheDir, `${key}-${tool}-try${attempt}.png`);
  if (!existsSync(from)) throw new Error(`no attempt ${from}`);
  copyFileSync(from, path.join(cacheDir, `${key}-${tool}.png`));
  appendFileSync(
    path.join(cacheDir, 'log.jsonl'),
    JSON.stringify({
      at: new Date().toISOString(),
      id,
      step: 'pick',
      tool,
      attempt,
    }) + '\n'
  );
  const size = await webCopy(readFileSync(from), `${key}-${tool}.jpg`);
  console.log(`${id} ${tool}: picked attempt ${attempt}, ${size}`);
}

// waits for an APIMart task and adds what it cost to the run total
async function finish(taskId: string) {
  const started = Date.now();
  while (Date.now() - started < 5 * 60 * 1000) {
    await new Promise((r) => setTimeout(r, 4000));
    const state = await getImageEdit(apiKey, taskId);
    if (state.status === 'failed') throw new Error(state.reason);
    if (state.status === 'success') {
      spentUsd += state.costUsd ?? models.edit.apiCostUsd;
      return { url: state.imageUrl, costUsd: state.costUsd };
    }
  }
  throw new Error(`task ${taskId} timed out`);
}

// the same call as /api/apparel/generate, with the photos as data urls
async function editPhoto(
  prompt: string,
  photos: Buffer | Buffer[],
  aspectRatio: ApparelSettings['aspectRatio']
) {
  const taskId = await startImageEdit(
    apiKey,
    prompt,
    [photos]
      .flat()
      .map((photo) => `data:image/jpeg;base64,${photo.toString('base64')}`),
    aspectRatio
  );
  return finish(taskId);
}

const edit = (
  prompt: string,
  photos: Buffer | Buffer[],
  settings: ApparelSettings
) => editPhoto(prompt, photos, settings.aspectRatio);

// a sample garment photo, from the same model
async function textToImage(prompt: string) {
  const resp = await fetch('https://api.apimart.ai/v1/images/generations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: models.edit.model,
      version: models.edit.version,
      prompt,
      size: '1:1',
      resolution: models.edit.resolution,
      n: 1,
    }),
  });
  const data = await resp.json();
  const taskId = data?.data?.[0]?.task_id || data?.data?.id;
  if (!taskId) throw new Error(`text to image failed: ${JSON.stringify(data)}`);
  return finish(taskId);
}

async function download(url: string) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`download failed: ${resp.status}`);
  return Buffer.from(await resp.arrayBuffer());
}

async function makeCase(c: Case) {
  const key = c.id.toLowerCase();
  const beforePath = path.join(outDir, `${key}-before.jpg`);
  const afterPath = path.join(outDir, `${key}-after.jpg`);
  if (existsSync(beforePath) && existsSync(afterPath)) {
    console.log(`${c.id}: exists, skipped`);
    return;
  }
  const settings = parseSettings(c.tool, c.settings);
  if (!settings) throw new Error(`${c.id}: invalid settings`);

  // 1. the sample garment photo; an existing one is reused, so deleting
  // only the "after" file remakes the result from the same input. Cases
  // with a collar photo keep their inputs in the cache, because their
  // public "before" image carries an inset.
  const inputPath = path.join(cacheDir, `${key}-input.jpg`);
  const beforeRaw = existsSync(inputPath)
    ? readFileSync(inputPath)
    : !c.collar && existsSync(beforePath)
      ? readFileSync(beforePath)
      : await download((await textToImage(`${c.before} ${SCENE}`)).url);

  // 2. normalised like /api/apparel/upload, sent like /api/apparel/generate
  const normalise = (image: Buffer) =>
    sharp(image)
      .rotate()
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 95 })
      .toBuffer();
  const upload = await normalise(beforeRaw);
  const photos = [upload];
  if (c.collar) {
    writeFileSync(inputPath, upload);
    const collarPath = path.join(cacheDir, `${key}-collar.jpg`);
    if (!existsSync(collarPath)) {
      const made = await editPhoto(c.collar, upload, '1:1');
      logCall({
        id: c.id,
        step: 'collar',
        model: models.edit.model,
        prompt: c.collar,
        costUsd: made.costUsd,
      });
      writeFileSync(collarPath, await normalise(await download(made.url)));
    }
    photos.push(readFileSync(collarPath));
  }
  const prompt = buildPrompt(c.tool, settings, c.collar ? ['collar'] : []);
  const { url: resultUrl, costUsd } = await edit(prompt, photos, settings);
  logCall({
    id: c.id,
    step: c.tool,
    model: models.edit.model,
    prompt,
    settings,
    costUsd,
  });

  // 3. the live post-processing, untouched, then resized for the web
  const processed = await processResult(resultUrl, settings);
  // full size kept for checking details against the input
  writeFileSync(path.join(cacheDir, `${key}-after.jpg`), processed.body);

  let beforeImage = sharp(upload).resize({
    width: WEB_EDGE,
    height: WEB_EDGE,
    fit: 'inside',
  });
  if (c.collar) {
    // the collar photo as a framed inset in the bottom right corner
    const inset = await sharp(photos[1])
      .resize({ width: 300, height: 300, fit: 'cover' })
      .extend({ top: 6, bottom: 6, left: 6, right: 6, background: '#ffffff' })
      .toBuffer();
    beforeImage = sharp(
      await beforeImage
        .composite([{ input: inset, gravity: 'southeast' }])
        .toBuffer()
    );
  }
  const before = await beforeImage
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  const after = await sharp(processed.body)
    .flatten({ background: '#ffffff' })
    .resize({ width: WEB_EDGE, height: WEB_EDGE, fit: 'inside' })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  writeFileSync(beforePath, before.data);
  writeFileSync(afterPath, after.data);
  console.log(
    `${c.id}: before ${before.info.width}x${before.info.height}, after ${after.info.width}x${after.info.height}`
  );
}

async function main() {
  const only = process.argv.slice(2);
  if (!only.length || only[0]?.startsWith('v2-')) {
    await makeV2(only.length ? only : ['v2-plan']);
    return;
  }
  if (!apiKey) {
    console.error('Set APIMART_API_KEY in .env.development first.');
    process.exit(1);
  }
  mkdirSync(outDir, { recursive: true });
  mkdirSync(cacheDir, { recursive: true });
  if (
    only.some((id) => /^C[1-8]$/.test(id)) ||
    only[0] === 'category-pick' ||
    only[0] === 'category-status'
  ) {
    await makeCategories(only);
    return;
  }
  if (only[0] === 'pick') {
    await pickPair(only[1], only[2] as ApparelTool, only[3]);
    return;
  }
  const todo = only.length ? cases.filter((c) => only.includes(c.id)) : cases;
  for (const c of todo) {
    try {
      await makeCase(c);
    } catch (e: any) {
      console.error(`${c.id}: ${e.message}`);
    }
  }
  // pairs are paid calls: only the ones named on the command line
  for (const p of pairs.filter((p) => only.includes(p.id))) {
    try {
      await makePair(p);
    } catch (e: any) {
      console.error(`${p.id}: ${e.message}`);
    }
  }
  console.log(`spent this run: $${spentUsd.toFixed(4)}`);
}

// Category sets use the live model, prompt and post-processing; the only
// presentation change is the same 1024 px JPEG web copy used by P sets.
const categoryInputs = [
  [
    'C1',
    't-shirt',
    'A burgundy short-sleeve cotton T-shirt with a V-neck, no print, on a white mannequin torso on a stand.',
  ],
  [
    'C2',
    'hoodie',
    'A cobalt blue zip-front cotton hoodie with silver zipper and two separate front pockets, hood down, on a white mannequin torso on a stand.',
  ],
  [
    'C3',
    'denim-jacket',
    'A black washed denim trucker jacket, buttoned, with copper buttons and two chest flap pockets, on a wooden hanger.',
  ],
  [
    'C4',
    'dress',
    'An emerald green sleeveless knee-length A-line cotton dress with a square neckline and a plain fitted waist, on a white dress form on a stand, full length visible.',
  ],
  [
    'C5',
    'jeans',
    'A pair of ecru cream wide-leg high-waisted jeans with five pockets and a metal waist button, on a clip hanger, full length visible.',
  ],
  [
    'C6',
    'knit-sweater',
    'A brick red long-sleeve rib-knit sweater with a mock neck and ribbed cuffs, on a wooden hanger.',
  ],
  [
    'C7',
    'polo',
    'A deep purple short-sleeve cotton pique polo shirt with a two-button placket and ribbed collar, on a white mannequin torso on a stand.',
  ],
  [
    'C8',
    'button-down-shirt',
    'A caramel brown long-sleeve cotton button-down shirt with white buttons, buttoned front and one chest pocket, on a wooden hanger.',
  ],
] as const;
const CATEGORY_BUDGET = 0.35;
const RUN = 'garment-examples';
type CategoryShot =
  | 'input'
  | 'ghost'
  | 'angle'
  | 'back'
  | 'flatlay'
  | 'standard'
  | 'basic';
function categoryRows(run = RUN) {
  const file = path.join(cacheDir, 'log.jsonl');
  return existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
        .filter((row) => row.run === run)
    : [];
}
function categoryLatest(run = RUN) {
  const map = new Map<string, any>();
  for (const row of categoryRows(run)) if (row.call) map.set(row.call, row);
  for (const row of map.values()) {
    if (
      (row.step === 'completed' || row.costUsd !== undefined) &&
      (typeof row.costUsd !== 'number' ||
        !Number.isFinite(row.costUsd) ||
        row.costUsd < 0)
    )
      throw new Error('Invalid persisted cost; stop spending');
  }
  return map;
}
// A failed task is settled only when APIMart explicitly confirms zero cost.
// Unknown or charged failures still stop new spending for reconciliation.
function settledCategoryCall(row: { step: string; costUsd?: number }) {
  return (
    row.step === 'completed' || (row.step === 'failed' && row.costUsd === 0)
  );
}

function providerCost(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const cost = Number(value);
  return Number.isFinite(cost) && cost >= 0 ? cost : null;
}
interface CategoryPolicy {
  run: string;
  budgetUsd: number;
  resolution: string;
  sourceHash: string;
  sourceFile?: string;
  batch?: string;
  batchBudgetUsd?: number;
}

function checkCategoryBudgets(policy: CategoryPolicy, reservedUsd = 0) {
  const calls = [...categoryLatest(policy.run).values()];
  const total = calls.reduce((sum, row) => sum + (row.costUsd ?? 0), 0);
  if (total + reservedUsd > policy.budgetUsd + 1e-9)
    throw new Error('Hard campaign budget exhausted; stop');
  if (policy.batch) {
    if (!Number.isFinite(policy.batchBudgetUsd) || policy.batchBudgetUsd! <= 0)
      throw new Error('Missing batch budget; stop');
    const batchCost = calls
      .filter((row) => row.batch === policy.batch)
      .reduce((sum, row) => sum + (row.costUsd ?? 0), 0);
    if (batchCost + reservedUsd > policy.batchBudgetUsd! + 1e-9)
      throw new Error('Hard batch budget exhausted; stop');
    // Never start the second batch from an empty alternate cache and forget
    // the first batch's 42 paid tasks. Both batches share this durable ledger.
    const first = calls.filter((row) =>
      /^(D(?:[1-9]|1[0-2])|M[1-4])$/.test(row.id)
    );
    const firstCost = first.reduce((sum, row) => sum + (row.costUsd ?? 0), 0);
    if (first.length < 42 || firstCost + 1e-9 < 0.379)
      throw new Error('The complete first-batch ledger is required; stop');
  }
  return total;
}

async function categoryCall(
  id: string,
  shot: CategoryShot,
  attempt: number,
  prompt: string,
  settings?: ApparelSettings,
  photo?: Buffer,
  policy: CategoryPolicy = {
    run: RUN,
    budgetUsd: CATEGORY_BUDGET,
    resolution: '1K',
    sourceHash: '',
  }
) {
  const { run, budgetUsd, resolution, sourceHash } = policy;
  if (!['1K', '2K'].includes(resolution))
    throw new Error('Unknown image cost; stop');
  const reservedUsd =
    resolution === '2K'
      ? processingModes.standard.apiCostUsd
      : models.edit.apiCostUsd;
  if (!Number.isFinite(reservedUsd) || reservedUsd <= 0)
    throw new Error('Missing image cost; stop');
  const call = `${id}:${shot}:${attempt}`;
  let previous = categoryLatest(run).get(call);
  if (previous?.step === 'uncertain')
    throw new Error(`${call}: uncertain submission; stop, never submit twice`);
  if (!previous) {
    const calls = [...categoryLatest(run).values()];
    if (calls.some((row) => !settledCategoryCall(row)))
      throw new Error('Unresolved cost/task; resume that task first');
    checkCategoryBudgets(policy, reservedUsd);
    const record = {
      run,
      call,
      id,
      shot,
      attempt,
      model: { ...models.edit, resolution, apiCostUsd: reservedUsd },
      prompt,
      settings,
      sourceHash,
      retryReason: process.env.EXAMPLES_V2_RETRY_REASON || undefined,
      reservedUsd,
      sourceFile: policy.sourceFile,
      batch: policy.batch,
      batchBudgetUsd: policy.batchBudgetUsd,
      campaignBudgetUsd: policy.budgetUsd,
    };
    logCall({ ...record, step: 'uncertain' });
    const response = await fetch(
      'https://api.apimart.ai/v1/images/generations',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          model: models.edit.model,
          version: models.edit.version,
          prompt,
          size: settings?.aspectRatio || '1:1',
          resolution,
          n: 1,
          ...(photo
            ? {
                image_urls: [
                  `data:image/jpeg;base64,${photo.toString('base64')}`,
                ],
              }
            : {}),
        }),
      }
    );
    if (!response.ok)
      throw new Error(
        `APIMart HTTP ${response.status}; submission uncertain, do not retry POST`
      );
    const data = await response.json();
    const taskId = data?.data?.[0]?.task_id || data?.data?.id;
    if (!taskId) throw new Error('Missing task id; do not retry POST');
    previous = { ...record, step: 'started', taskId };
    logCall(previous);
  }
  // Query the original task even after restart/download failure. No new POST.
  for (let poll = 0; poll < 150; poll++) {
    const response = await fetch(
      `https://api.apimart.ai/v1/tasks/${encodeURIComponent(previous.taskId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(30000),
      }
    );
    if (!response.ok) throw new Error(`APIMart query HTTP ${response.status}`);
    const { data } = await response.json();
    if (data?.status === 'failed') {
      const failedCost = providerCost(data.cost);
      logCall({
        ...previous,
        step: 'failed',
        costUsd: failedCost ?? undefined,
        failureReason:
          typeof data.error?.message === 'string'
            ? data.error.message
            : undefined,
      });
      throw new Error(
        `${call}: provider failed; reconcile actual cost before continuing`
      );
    }
    if (data?.status === 'completed') {
      const costUsd = providerCost(data.cost);
      if (costUsd === null)
        throw new Error('Missing actual cost or invalid cost; stop spending');
      if (previous.step !== 'completed' || previous.costUsd !== costUsd)
        logCall({ ...previous, step: 'completed', costUsd });
      const total = [...categoryLatest(run).values()].reduce(
        (sum, row) => sum + (row.costUsd ?? 0),
        0
      );
      console.log(`${call}: completed $${costUsd}, total $${total.toFixed(4)}`);
      if (total > budgetUsd + 1e-9)
        throw new Error('Provider cost exceeds hard budget; stop');
      checkCategoryBudgets(policy);
      const url = data.result?.images?.[0]?.url?.[0];
      if (!url) throw new Error('No result URL');
      return url as string;
    }
    await new Promise((resolve) => setTimeout(resolve, 4000));
  }
  throw new Error(`${call}: timed out; resume task, do not submit again`);
}
async function makeCategories(only: string[]) {
  if (only[0] === 'category-status') {
    const calls = [...categoryLatest().values()];
    console.log(
      JSON.stringify(
        {
          run: RUN,
          budgetUsd: CATEGORY_BUDGET,
          actualCostUsd: calls.reduce(
            (sum, row) => sum + (row.costUsd || 0),
            0
          ),
          completedCalls: calls.filter((row) => row.step === 'completed')
            .length,
          unresolvedCalls: calls
            .filter((row) => row.step !== 'completed')
            .map((row) => row.call),
        },
        null,
        2
      )
    );
    return;
  }
  if (only[0] === 'category-pick') {
    const [, id, shot, attempt] = only;
    if (
      !categoryInputs.some((row) => row[0] === id) ||
      !['ghost', 'angle', 'flatlay'].includes(shot) ||
      !/^[1-3]$/.test(attempt)
    )
      throw new Error('Invalid category pick');
    const key = id.toLowerCase();
    const from = path.join(cacheDir, `${key}-${shot}-try${attempt}.jpg`);
    copyFileSync(from, path.join(cacheDir, `${key}-${shot}.jpg`));
    await webCopy(readFileSync(from), `${key}-${shot}.jpg`);
    logCall({ run: RUN, id, shot, step: 'pick', attempt: Number(attempt) });
    return;
  }
  for (const [id, category, input] of categoryInputs.filter((row) =>
    only.includes(row[0])
  )) {
    const key = id.toLowerCase();
    const inputType = ['C3', 'C5', 'C6', 'C8'].includes(id)
      ? 'hanger'
      : 'mannequin';
    const inputPath = path.join(cacheDir, `${key}-input.jpg`);
    if (!existsSync(inputPath)) {
      const url = await categoryCall(id, 'input', 1, `${input} ${PAIR_SCENE}`);
      writeFileSync(
        inputPath,
        await sharp(await download(url))
          .rotate()
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 95 })
          .toBuffer()
      );
    }
    const photo = readFileSync(inputPath);
    await webCopy(photo, `${key}-input.jpg`);
    for (const shot of (id === 'C5'
      ? ['ghost', 'flatlay']
      : ['ghost', 'angle', 'flatlay']) as CategoryShot[]) {
      if (existsSync(path.join(cacheDir, `${key}-${shot}.jpg`))) continue;
      const unresolved = [...categoryLatest().values()].filter(
        (row) => row.step !== 'completed'
      );
      if (
        unresolved.length &&
        !unresolved.some((row) => row.id === id && row.shot === shot)
      )
        continue;
      const rows = categoryRows().filter(
        (row) => row.id === id && row.shot === shot && row.call
      );
      const last = rows.at(-1);
      const attempt =
        last &&
        !existsSync(
          path.join(cacheDir, `${key}-${shot}-try${last.attempt}.jpg`)
        )
          ? last.attempt
          : (last?.attempt || 0) + 1;
      if (attempt > MAX_ATTEMPTS) {
        console.log(`${id} ${shot}: max attempts used`);
        continue;
      }
      const tool: ApparelTool = shot === 'flatlay' ? 'flatlay' : 'ghost';
      const settings = parseSettings(tool, {
        inputType,
        view: shot === 'angle' ? 'angle' : 'front',
        background: 'white',
        aspectRatio: '1:1',
        padding: 'standard',
      });
      if (!settings) throw new Error('Invalid category settings');
      const prompt = buildPrompt(tool, settings);
      const url = await categoryCall(
        id,
        shot,
        attempt,
        prompt,
        settings,
        photo
      );
      const processed = await processResult(url, settings);
      writeFileSync(
        path.join(cacheDir, `${key}-${shot}-try${attempt}.jpg`),
        processed.body
      );
      console.log(
        `${id} (${category}) ${shot} try ${attempt} ready for visual check`
      );
    }
  }
}

// This campaign has its own cumulative budget in the existing JSONL ledger.
// Plan/status/pick never need a provider key. No generation happens by default.
const V2_RUN = 'examples-v2-2026-10-03';
const V2_BUDGET = 4.0;
type V2Shot = 'ghost' | 'angle' | 'back' | 'flatlay';
interface V2Sample {
  id: string;
  inputType: InputType;
  input: string;
  shots: V2Shot[];
  flat?: Partial<ApparelSettings>;
  outputSettings?: Partial<ApparelSettings>;
  resultResolution?: '1K' | '2K';
  category?: string;
  ghostFrom?: { id: string; shot: V2Shot };
}
const V2_SCENE =
  'An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Mildly imperfect framing and realistic fabric wrinkles, all parts of the garment and its support fully visible with room around every edge. No face, no real brand names or logos, no writing, no watermark. The only decoration is the garment design specified here.';
const v2Samples: V2Sample[] = [
  {
    id: 'D1',
    inputType: 'mannequin',
    input:
      'An ivory short-sleeve crew-neck T-shirt with three simple burnt-orange geometric shapes printed together at the centre of the chest, on a white mannequin torso. A home window at the left provides natural light; the phone is tilted a little. Front view.',
    shots: ['ghost', 'flatlay'],
    flat: { background: 'white', aspectRatio: '1:1' },
  },
  {
    id: 'D2',
    inputType: 'mannequin',
    input:
      'A blue-and-white fine vertically striped long-sleeve collared shirt, with six white front buttons and one left chest pocket, on a white mannequin torso beside a household wardrobe. Warm indoor lamplight, mild uneven shadows. Front view.',
    shots: ['ghost', 'angle', 'flatlay'],
    flat: { background: 'lightgray', aspectRatio: '4:5' },
  },
  {
    id: 'D3',
    inputType: 'mannequin',
    input:
      'A mustard-yellow short puffer jacket with horizontal padded channels, a black central zipper and two zip pockets, on a white mannequin torso in the corner of a home room. Natural light from a side window. Front view.',
    shots: ['ghost', 'back', 'flatlay'],
    flat: { background: 'linen', aspectRatio: '3:4' },
  },
  {
    id: 'D4',
    inputType: 'hanger',
    input:
      'A khaki long double-breasted trench coat with six dark front buttons in two columns, a tied fabric belt and two hip pockets, hanging on a wooden hanger from a hook behind a bedroom door. Slight fabric creases, diffuse daylight. Front view.',
    shots: ['ghost', 'angle', 'back', 'flatlay'],
    flat: { background: 'wood', aspectRatio: '3:4' },
  },
  {
    id: 'D5',
    inputType: 'hanger',
    input:
      'A sage-green cable-knit cardigan with a V-shaped front opening, five cream buttons and long sleeves, hanging on a wooden hanger in front of a household wardrobe door. Visible cable-knit stitches in natural window light. Front view.',
    shots: ['ghost', 'angle', 'flatlay'],
    flat: { background: 'white', aspectRatio: '4:5' },
  },
  {
    id: 'D6',
    inputType: 'hanger',
    input:
      'A terracotta long-sleeve midi shirt dress with a pointed collar, seven cream front buttons, a tied fabric waist belt and two side pockets, hanging on a wooden hanger over a home door frame. Slight warm indoor colour cast. Front view, entire dress visible.',
    shots: ['ghost', 'flatlay'],
    flat: { background: 'lightgray', aspectRatio: '3:4' },
  },
  {
    id: 'D7',
    inputType: 'flatlay',
    input:
      'Light-blue washed denim shorts with two front scoop pockets, one small coin pocket, one metal waist button and folded cuffs, laid on a home wooden floor. Side-window daylight, a slightly tilted phone view from above. Front side up.',
    shots: ['ghost'],
  },
  {
    id: 'D8',
    inputType: 'flatlay',
    input:
      'A burgundy pleated knee-length skirt with a plain waistband, laid out on a lightly wrinkled pale cotton bed sheet in a bedroom. Natural daylight, slightly off-centre phone view from above. Front side up.',
    shots: ['ghost'],
  },
  {
    id: 'D9',
    inputType: 'flatlay',
    input:
      'A pale-yellow short-sleeve infant romper with a round neck, three ivory snaps at the crotch and a tiny plain patch pocket on the left chest, laid out on slightly wrinkled cotton cloth beside a home window. Photograph from above, front side up, no person.',
    shots: ['ghost'],
  },
  {
    id: 'D10',
    inputType: 'worn',
    input:
      'An adult wearing a dusty-rose ribbed sleeveless athletic tank top with a round neckline and black shorts, standing in a bedroom in natural window light. Crop strictly below the neck, no chin or face; the full tank top and hem are visible. Front view, arms held slightly away from the sides.',
    shots: ['flatlay'],
    flat: { background: 'linen', aspectRatio: '4:5' },
  },
  {
    id: 'D11',
    inputType: 'worn',
    input:
      'An adult wearing charcoal-grey jogger sweatpants with a cream drawstring, two side pockets and elastic ankle cuffs, standing on a home wooden floor. Photograph from the waist to below the feet; no upper body or face. Mild warm indoor light, front view.',
    shots: ['flatlay'],
    flat: { background: 'white', aspectRatio: '3:4' },
  },
  {
    id: 'D12',
    inputType: 'worn',
    input:
      'An adult wearing a lavender crew-neck long-sleeve sweatshirt with one small embroidered white five-petal flower and green stem on the left chest, with plain dark trousers, in a home room under slightly warm lamplight. Crop strictly below the neck, no chin or face; both cuffs and the whole sweatshirt hem visible. Front view, arms held slightly away from the sides.',
    shots: ['flatlay'],
    flat: { background: 'wood', aspectRatio: '1:1' },
  },
];
interface V2Comparison {
  id: string;
  source: string;
  shot: V2Shot;
  targetResolution?: '1K' | '2K';
}
const v2Comparisons: V2Comparison[] = [
  { id: 'M1', source: 'D1', shot: 'flatlay' },
  { id: 'M2', source: 'D2', shot: 'flatlay' },
  { id: 'M3', source: 'D5', shot: 'ghost' },
  { id: 'M4', source: 'D12', shot: 'flatlay' },
];
const PROFESSIONAL_BATCH = 'professional-examples-2026-10-03';
const PROFESSIONAL_BUDGET = 1.5;
const PROFESSIONAL_SCENE =
  'An attentive small clothing seller taking a clear smartphone photograph at home, not studio lighting. Ample soft natural daylight, simple domestic background, thoughtfully arranged garment with its real texture and seams visible. All parts of the garment fully in frame with generous space at every edge. No face, no chin, no real brand names or logos, no writing, no watermark. The only decoration is the garment design specified here.';
const professionalSamples: V2Sample[] = [
  {
    id: 'D13',
    category: 'blazer',
    inputType: 'mannequin',
    input:
      'A premium charcoal-grey wool herringbone single-breasted tailored blazer on a plain white mannequin torso, photographed carefully with a smartphone beside a bright home window against a simple light wall. Notched lapels, two dark horn front buttons, two welt hip pockets with flaps, one small left chest welt pocket, three small cuff buttons per sleeve, fine understated pick stitching along the lapels and pocket flaps. The dense small herringbone weave is visibly woven, not a printed pattern. The blazer has a natural tailored shape, pressed but not artificially perfect, both sleeves and the whole hem visible. Straight-on front photo, generous space around the full garment.',
    shots: ['ghost', 'angle', 'flatlay'],
    resultResolution: '2K',
    outputSettings: {
      aspectRatio: '4:5',
    },
    flat: {
      background: 'white',
      aspectRatio: '4:5',
    },
  },
  {
    id: 'D14',
    category: 'silk-blouse',
    inputType: 'hanger',
    input:
      'A champagne-beige pure silk satin long-sleeve tie-neck blouse carefully arranged on a plain wooden hanger on a household wardrobe door, photographed with a smartphone in generous indirect daylight from a nearby window. A soft narrow neck tie tied in a modest loose bow, five small pearlescent front buttons, narrow buttoned cuffs and a softly curved hem. Fine French-seam construction, a subtle natural silk lustre with small draping folds, no glitter, no plastic shine. Both sleeves hang naturally away from the sides; the bow, cuffs and full hem are visible. Simple pale background, straight-on photo of the whole blouse with room around it.',
    shots: ['ghost', 'angle', 'flatlay'],
    resultResolution: '2K',
    outputSettings: {
      aspectRatio: '4:5',
    },
    flat: {
      background: 'linen',
      aspectRatio: '4:5',
    },
  },
  {
    id: 'D15',
    category: 'leather-jacket',
    inputType: 'mannequin',
    input:
      'A deep oxblood supple lambskin leather biker jacket on a plain white mannequin torso, photographed carefully with a smartphone in a bright ordinary home room near a large window. An asymmetrical silver main zipper closed to the lapel, two diagonal zipped hip pockets, one short horizontal zipped chest pocket, small silver lapel snaps and zipped cuffs. Fine double topstitching traces the panels, visible natural fine leather grain and softly broken-in folds, matte silver hardware, no belt, no writing. The jacket is neatly settled on the mannequin, with the full sleeves and complete hem visible. Simple pale wall behind it, even window daylight, frontal view with space around the garment.',
    shots: ['ghost', 'angle', 'flatlay'],
    resultResolution: '2K',
    outputSettings: {
      aspectRatio: '4:5',
    },
    flat: {
      background: 'wood',
      aspectRatio: '4:5',
    },
  },
  {
    id: 'D16',
    category: 'knit-dress',
    inputType: 'hanger',
    input:
      'A deep teal fine-gauge rib-knit sleeveless midi dress neatly arranged on a smooth wooden hanger at a home door frame, photographed carefully with a smartphone in bright natural daylight. A square neckline with a narrow knitted binding, closely spaced vertical ribs, a softly shaped waist, a modest A-line skirt, a straight knitted hem and small tidy armhole bindings. The yarn is dense, soft and visibly knitted, with a subtle alternating rib structure and no print, buttons or embellishments. The entire dress from hanger to below the hem is visible, with no folds hiding the front. Simple pale door, frontal photo, comfortable space on every side.',
    shots: ['ghost', 'flatlay'],
    resultResolution: '2K',
    outputSettings: {
      aspectRatio: '3:4',
    },
    flat: {
      background: 'linen',
      aspectRatio: '3:4',
    },
  },
  {
    id: 'D17',
    category: 'waistcoat',
    inputType: 'mannequin',
    input:
      'A warm ivory tonal floral-jacquard tailored waistcoat on a plain white mannequin torso, carefully photographed with a smartphone against a simple light wall beside a home window. A V-shaped front, four small dark brown horn buttons, two narrow horizontal welt pockets, gently pointed front hem tips and fine matching topstitching. The small jacquard leaf-and-flower motifs are woven into the cloth in the same ivory colour, visible through subtle texture, not bright embroidery and not printed. Neatly pressed fabric, natural fitted waistcoat proportions. All armholes, buttons, pockets and both hem tips visible, whole garment and support in the frame with space around them, frontal daylight photo.',
    shots: ['ghost'],
    resultResolution: '2K',
    outputSettings: {
      aspectRatio: '4:5',
    },
  },
  {
    id: 'D18',
    category: 'jumpsuit',
    inputType: 'hanger',
    input:
      'An olive-green linen-cotton full-length utility jumpsuit, carefully smoothed and arranged on a sturdy plain wooden hanger on a hook behind a home door, photographed with a smartphone in bright window daylight. A pointed collar, five small brown coconut front buttons above the waist, two rectangular chest patch pockets, two large hip patch pockets, a self-fabric waist belt tied simply, full-length gently tapered legs and plain ankle hems. Visible fine linen slubs, tidy double seams along the pockets and leg panels, relaxed adult proportions. The whole jumpsuit from collar through both ankle hems is fully visible and separated from the simple light door behind it. Straight-on photo with generous room around both sleeves and legs. The visible inside back neck is entirely uninterrupted olive fabric: absolutely no woven neck label, size label, brand label, hang tag, letters or numbers anywhere on this fictional garment.',
    shots: ['ghost', 'flatlay'],
    resultResolution: '2K',
    outputSettings: {
      aspectRatio: '3:4',
    },
    flat: {
      background: 'wood',
      aspectRatio: '3:4',
    },
  },
  {
    id: 'D19',
    category: 'track-top',
    inputType: 'mannequin',
    input:
      'A rust-red premium French-terry half-zip athletic tracksuit top, without a hood, on a plain white mannequin torso. A small stand collar, one short matte silver centre zipper, curved raglan sleeves, narrow cream piping following the shoulder and sleeve seams, ribbed cuffs and ribbed hem, no pockets and no decoration. The cotton fabric has a dense soft surface with realistic fine grain, the ribbing and parallel seam stitches are clearly visible. Carefully straightened and photographed with a smartphone near a home window in bright even daylight, a simple pale wall behind. Complete neck, sleeves, cuffs and hem visible with space around the garment, straight-on front view.',
    shots: ['ghost'],
    resultResolution: '2K',
    outputSettings: {
      aspectRatio: '1:1',
    },
  },
  {
    id: 'D20',
    category: 'tunic',
    inputType: 'worn',
    input:
      'An adult wearing an ecru linen longline tunic in a bright ordinary bedroom, photographed carefully with a smartphone from strictly below the neck to mid-thigh, no chin and no face. The whole tunic and both cuffs are visible above plain dark trousers; the arms are held a little away from the sides. A short stand collar, a half-length front placket with four small fabric-covered buttons, three-quarter sleeves with narrow cuffs, a straight hem with short side slits, and one delicate tonal sage-green embroidered leafy sprig on the left chest. The sprig has one slender stem and six small oval leaves, three on either side, made of fine satin stitches. Visible natural linen slubs, tidy matching seams, thoughtfully smoothed but still a real worn garment. Bright indirect window daylight, simple pale background, frontal view with room around every edge of the tunic.',
    shots: ['flatlay', 'ghost'],
    resultResolution: '2K',
    outputSettings: {
      aspectRatio: '4:5',
    },
    flat: {
      background: 'wood',
      aspectRatio: '4:5',
    },
    ghostFrom: {
      id: 'D20',
      shot: 'flatlay',
    },
  },
];
const professionalComparisons: V2Comparison[] = [
  {
    id: 'M5',
    source: 'D13',
    shot: 'ghost',
    targetResolution: '1K',
  },
  {
    id: 'M6',
    source: 'D14',
    shot: 'flatlay',
    targetResolution: '1K',
  },
  {
    id: 'M7',
    source: 'D15',
    shot: 'ghost',
    targetResolution: '1K',
  },
  {
    id: 'M8',
    source: 'D16',
    shot: 'ghost',
    targetResolution: '1K',
  },
  {
    id: 'M9',
    source: 'D17',
    shot: 'ghost',
    targetResolution: '1K',
  },
  {
    id: 'M10',
    source: 'D18',
    shot: 'flatlay',
    targetResolution: '1K',
  },
  {
    id: 'M11',
    source: 'D19',
    shot: 'ghost',
    targetResolution: '1K',
  },
  {
    id: 'M12',
    source: 'D20',
    shot: 'flatlay',
    targetResolution: '1K',
  },
];
const isProfessionalId = (id: string) =>
  professionalSamples.some((x) => x.id === id) ||
  professionalComparisons.some((x) => x.id === id);
function professionalPlan() {
  const standardCalls = professionalSamples.reduce(
    (sum, x) => sum + x.shots.length,
    0
  );
  return {
    run: V2_RUN,
    batch: PROFESSIONAL_BATCH,
    batchBudgetUsd: PROFESSIONAL_BUDGET,
    cumulativeBudgetUsd: V2_BUDGET,
    previousActualCostUsd: 0.379,
    initialCalls:
      professionalSamples.length +
      standardCalls +
      professionalComparisons.length,
    estimatedInitialCostUsd: Number(
      (
        (professionalSamples.length + professionalComparisons.length) *
          models.edit.apiCostUsd +
        standardCalls * processingModes.standard.apiCostUsd
      ).toFixed(4)
    ),
    samples: professionalSamples.map((sample) => ({
      ...sample,
      prompt: `${sample.input} ${PROFESSIONAL_SCENE}`,
      outputs: sample.shots.map((shot) => ({
        shot,
        ...v2Settings(sample, shot),
      })),
    })),
    comparisons: professionalComparisons,
  };
}
function v2Settings(sample: V2Sample, shot: V2Shot) {
  const tool: ApparelTool = shot === 'flatlay' ? 'flatlay' : 'ghost';
  const settings = parseSettings(tool, {
    inputType:
      shot !== 'flatlay' && sample.ghostFrom ? 'flatlay' : sample.inputType,
    view: shot === 'angle' || shot === 'back' ? shot : 'front',
    background: 'white',
    aspectRatio: '1:1',
    padding: 'standard',
    ...sample.outputSettings,
    ...(shot === 'flatlay' ? sample.flat : {}),
  });
  if (!settings) throw new Error(`${sample.id}: unsupported ${shot} settings`);
  return { tool, settings };
}
function v2Status() {
  const calls = [...categoryLatest(V2_RUN).values()];
  const unresolved = calls.filter((row) => !settledCategoryCall(row));
  const knownActualCostUsd = calls.reduce(
    (sum, row) => sum + (row.costUsd ?? 0),
    0
  );
  console.log(
    JSON.stringify(
      {
        run: V2_RUN,
        budgetUsd: V2_BUDGET,
        paidSubmissions: calls.length,
        completedCalls: calls.filter((row) => row.step === 'completed').length,
        failedCalls: calls.filter((row) => row.step === 'failed').length,
        actualCostUsd: calls.every((row) => typeof row.costUsd === 'number')
          ? knownActualCostUsd
          : null,
        knownActualCostUsd,
        unresolvedCalls: unresolved.map((row) => row.call),
        professionalBatch: {
          budgetUsd: PROFESSIONAL_BUDGET,
          calls: calls.filter((row) => row.batch === PROFESSIONAL_BATCH).length,
          actualCostUsd: calls
            .filter((row) => row.batch === PROFESSIONAL_BATCH)
            .reduce((sum, row) => sum + (row.costUsd ?? 0), 0),
        },
      },
      null,
      2
    )
  );
}
async function makeV2(args: string[]) {
  const [command, id, shot, pickAttempt] = args;
  if (command === 'v2-plan-batch2') {
    console.log(JSON.stringify(professionalPlan(), null, 2));
    return;
  }
  if (command === 'v2-plan') {
    console.log(
      JSON.stringify(
        {
          run: V2_RUN,
          budgetUsd: V2_BUDGET,
          initialCalls: 39,
          estimatedInitialCostUsd: 35 * 0.0085 + 4 * 0.014,
          samples: v2Samples.map((sample) => ({
            ...sample,
            prompt: `${sample.input} ${V2_SCENE}`,
            outputs: sample.shots.map((output) => ({
              shot: output,
              ...v2Settings(sample, output),
            })),
          })),
          comparisons: v2Comparisons,
        },
        null,
        2
      )
    );
    return;
  }
  if (command === 'v2-status') {
    v2Status();
    return;
  }
  if (!['v2-generate', 'v2-pick'].includes(command))
    throw new Error('Unknown v2 command; no request sent');
  const sample = [...v2Samples, ...professionalSamples].find(
    (row) => row.id === id
  );
  const comparison = [...v2Comparisons, ...professionalComparisons].find(
    (row) => row.id === id
  );
  const professional = isProfessionalId(id);
  if (!sample && !comparison)
    throw new Error('Unknown sample; no request sent');
  const validShot = sample
    ? shot === 'input' || sample.shots.includes(shot as V2Shot)
    : shot === (comparison?.targetResolution === '1K' ? 'basic' : 'standard');
  if (!validShot)
    throw new Error('Unsupported tool/input/view combination; no request sent');
  mkdirSync(cacheDir, { recursive: true });
  const key = id.toLowerCase();
  const selected = path.join(cacheDir, `${key}-${shot}.jpg`);
  if (command === 'v2-pick') {
    if (!/^[1-3]$/.test(pickAttempt || ''))
      throw new Error('Attempt must be 1–3');
    const call = categoryLatest(V2_RUN).get(`${id}:${shot}:${pickAttempt}`);
    if (call?.step !== 'completed')
      throw new Error('Only completed, cost-confirmed outputs can be picked');
    const from = path.join(cacheDir, `${key}-${shot}-try${pickAttempt}.jpg`);
    if (
      shot === 'input' &&
      existsSync(selected) &&
      !readFileSync(selected).equals(readFileSync(from))
    )
      throw new Error('The fixed input cannot be replaced');
    copyFileSync(from, selected);
    mkdirSync(outDir, { recursive: true });
    const dimensions = await webCopy(readFileSync(from), `${key}-${shot}.jpg`);
    logCall({
      run: V2_RUN,
      id,
      shot,
      step: 'pick',
      attempt: Number(pickAttempt),
      dimensions,
      batch: professional ? PROFESSIONAL_BATCH : undefined,
    });
    console.log(`${id} ${shot}: picked attempt ${pickAttempt}, ${dimensions}`);
    return;
  }
  if (process.env.EXAMPLES_V2_PAID_APPROVED !== '2026-10-03')
    throw new Error(
      'Paid generation requires the owner’s explicit confirmation first'
    );
  if (
    professional &&
    process.env.EXAMPLES_V2_BATCH2_PAID_APPROVED !== '2026-10-03'
  )
    throw new Error(
      'Second batch requires the owner’s explicit confirmation first'
    );
  if (!apiKey) throw new Error('APIMART_API_KEY is required');
  if (
    models.edit.model !== 'gpt-image-2.5-ext' ||
    models.edit.version !== 'sunburst'
  )
    throw new Error('Unknown model pricing; stop');
  if (existsSync(selected))
    throw new Error(
      'An inspected result is already selected; no automatic extra attempt'
    );
  const lock = path.join(cacheDir, `${V2_RUN}.lock`);
  const lockFd = openSync(lock, 'wx');
  try {
    writeSync(lockFd, `${process.pid}\n`);
    fsyncSync(lockFd);
    let settings: ApparelSettings | undefined;
    let photo: Buffer | undefined;
    let prompt: string;
    let resolution = '1K';
    let sourceFile: string | undefined;
    if (comparison) {
      const rows = categoryRows(V2_RUN);
      const picked = rows
        .filter(
          (row) =>
            row.id === comparison.source &&
            row.shot === comparison.shot &&
            row.step === 'pick'
        )
        .at(-1);
      const base =
        picked &&
        categoryLatest(V2_RUN).get(
          `${comparison.source}:${comparison.shot}:${picked.attempt}`
        );
      if (!base || base.step !== 'completed')
        throw new Error(
          professional
            ? 'Inspect and pick the standard result before its basic comparison'
            : 'Inspect and pick the 1K result before making its 2K comparison'
        );
      resolution = comparison.targetResolution || '2K';
      const comparisonTool =
        comparison.shot === 'flatlay' ? 'flatlay' : 'ghost';
      settings = parseSettings(comparisonTool, base.settings)!;
      if (!settings) throw new Error('Invalid matched comparison settings');
      prompt = base.prompt;
      if (professional && base.model?.resolution !== '2K')
        throw new Error('Pick the standard result before its basic comparison');
      sourceFile =
        base.sourceFile || `${comparison.source.toLowerCase()}-input.jpg`;
      if (
        typeof sourceFile !== 'string' ||
        !/^[a-z0-9-]+\.jpg$/.test(sourceFile)
      )
        throw new Error('Invalid comparison source file; stop');
      photo = readFileSync(path.join(cacheDir, sourceFile));
      if (createHash('sha256').update(photo).digest('hex') !== base.sourceHash)
        throw new Error('Matched comparison input hash changed; stop');
      logCall({
        run: V2_RUN,
        id,
        step: 'comparison-base',
        source: comparison.source,
        shot: comparison.shot,
        attempt: picked.attempt,
      });
    } else if (shot === 'input') {
      prompt = `${sample!.input} ${professional ? PROFESSIONAL_SCENE : V2_SCENE}`;
    } else {
      const parsed = v2Settings(sample!, shot as V2Shot);
      settings = parsed.settings;
      prompt = buildPrompt(parsed.tool, settings);
      resolution = sample!.resultResolution || '1K';
      sourceFile =
        shot !== 'flatlay' && sample!.ghostFrom
          ? `${sample!.ghostFrom.id.toLowerCase()}-${sample!.ghostFrom.shot}.jpg`
          : `${key}-input.jpg`;
      photo = readFileSync(path.join(cacheDir, sourceFile));
    }
    const sourceHash = photo
      ? createHash('sha256').update(photo).digest('hex')
      : '';
    const last = [...categoryLatest(V2_RUN).values()]
      .filter((row) => row.id === id && row.shot === shot)
      .at(-1);
    const lastFile =
      last && path.join(cacheDir, `${key}-${shot}-try${last.attempt}.jpg`);
    const unchargedFailure =
      last?.step === 'failed' && last.costUsd === 0 && !existsSync(lastFile!);
    const attempt =
      last && !existsSync(lastFile!) && !unchargedFailure
        ? last.attempt
        : (last?.attempt || 0) + 1;
    if (attempt > MAX_ATTEMPTS) throw new Error('At most 3 attempts per image');
    // A terminal zero-cost provider failure produced no defective image.
    // One explicitly invoked next attempt may keep the matched prompt, but
    // still requires a reason, counts toward three and is logged before POST.
    if (
      last &&
      attempt > last.attempt &&
      ((last.prompt === prompt && !unchargedFailure) ||
        !process.env.EXAMPLES_V2_RETRY_REASON?.trim())
    )
      throw new Error(
        'Inspect the defect, change the live prompt/input scene, and record a retry reason before another paid attempt'
      );
    if (
      last &&
      attempt === last.attempt &&
      (last.prompt !== prompt ||
        last.sourceHash !== sourceHash ||
        JSON.stringify(last.settings) !== JSON.stringify(settings))
    )
      throw new Error(
        'Resume the existing task with its original input, prompt and settings'
      );
    const url = await categoryCall(
      id,
      shot as CategoryShot,
      attempt,
      prompt,
      settings,
      photo,
      {
        run: V2_RUN,
        budgetUsd: V2_BUDGET,
        resolution,
        sourceHash,
        sourceFile,
        ...(professional
          ? { batch: PROFESSIONAL_BATCH, batchBudgetUsd: PROFESSIONAL_BUDGET }
          : {}),
      }
    );
    // Raw provider bytes are kept for review; published results use exactly
    // the live tool post-processing followed only by the 1024px JPEG copy.
    writeFileSync(
      path.join(cacheDir, `${key}-${shot}-try${attempt}-provider`),
      await download(url)
    );
    const body = settings
      ? (await processResult(url, settings)).body
      : await sharp(
          readFileSync(
            path.join(cacheDir, `${key}-${shot}-try${attempt}-provider`)
          )
        )
          .rotate()
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 95 })
          .toBuffer();
    writeFileSync(
      path.join(cacheDir, `${key}-${shot}-try${attempt}.jpg`),
      body
    );
    console.log(
      `${id} ${shot}: attempt ${attempt} ready for visual inspection; not published`
    );
    v2Status();
  } finally {
    closeSync(lockFd);
    unlinkSync(lock);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
