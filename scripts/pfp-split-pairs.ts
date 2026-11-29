/**
 * Turns "pair" items of a produced batch into two matching square pfps.
 *
 *   npx tsx scripts/pfp-split-pairs.ts work/batches/<id>/manifest.json
 *
 * A pair is one 16:9 image with a character in each half (see plan.json
 * suffix.pair). Each half is cropped to a square and written as <n>-L.png /
 * <n>-R.png; manifest-split.json lists them as pfp items sharing a "matching"
 * set, ready for scripts/pfp-import.ts. Non-pair items are copied unchanged.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

type Side = { subject: string; alt: string };
type Item = { file: string; type: string; prompt: string; tags: string[]; alt: string; title?: string; left?: Side; right?: Side };

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('usage: pfp-split-pairs.ts <manifest.json>');
  const dir = path.dirname(file);
  const m = JSON.parse(readFileSync(file, 'utf8')) as { batch: string; model: string; costPerImageUsd: number; items: Item[] };
  const out: Array<Record<string, unknown>> = [];
  for (const it of m.items) {
    if (it.type !== 'pair' || !it.left || !it.right) {
      out.push(it);
      continue;
    }
    const src = path.join(dir, it.file);
    const meta = await sharp(src).metadata();
    const w = meta.width!;
    const h = meta.height!;
    const half = Math.floor(w / 2);
    const side = Math.min(half, h);
    // faces sit in the upper-middle: keep a little more of the top than the bottom
    const top = Math.max(0, Math.round((h - side) * 0.25));
    const base = it.file.replace(/\.png$/, '');
    const slug = `${m.batch}-${base}`;
    for (const [k, s] of [['L', it.left], ['R', it.right]] as const) {
      const left = k === 'L' ? Math.max(0, half - side) : half;
      const name = `${base}-${k}.png`;
      await sharp(src).extract({ left, top, width: side, height: side }).png().toFile(path.join(dir, name));
      out.push({
        file: name,
        type: 'pfp',
        prompt: it.prompt,
        tags: [...it.tags, s.subject],
        alt: s.alt,
        set: { slug, title: it.title ?? it.alt, kind: 'matching', role: k === 'L' ? 'left' : 'right' },
      });
    }
  }
  const outFile = path.join(dir, 'manifest-split.json');
  writeFileSync(outFile, JSON.stringify({ ...m, costPerImageUsd: Number((m.costPerImageUsd / 2).toFixed(4)), items: out }, null, 2));
  console.log(`wrote ${outFile}: ${out.length} items`);
}

main().then(() => process.exit(0));
