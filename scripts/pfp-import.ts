/**
 * Imports a production batch into the review queue (spec §5 step 3).
 *
 *   DATABASE_PROVIDER=sqlite DATABASE_URL=file:./work/pfphive.db \
 *     npx tsx scripts/pfp-import.ts work/batches/2026-11-25-a/manifest.json [--dry-run]
 *
 * manifest.json
 * {
 *   "batch": "2026-11-25-a",
 *   "model": "provider/model-name",
 *   "costPerImageUsd": 0.0166,
 *   "items": [
 *     {
 *       "file": "001.png",                      // relative to the manifest
 *       "type": "pfp",                          // pfp | banner | icon (default pfp)
 *       "prompt": "…",
 *       "tags": ["anime", "female", "dark", "purple", "girl", "discord-pfp"],
 *       "alt": "Dark purple anime girl pfp with cat-ear headphones",
 *       "set": { "slug": "neon-bloom", "title": "Neon Bloom", "kind": "profile", "role": "pfp" }   // optional
 *     }
 *   ]
 * }
 *
 * Each image is converted to WebP (pfp/icon 1024², banner 1360×544), written to
 * public/pfp/<subject>-<style>-<mood>-<color>-<id>.webp, its main color and 3-color
 * palette are extracted, and it is inserted with status "review". Unknown tags are
 * reported and skipped. Nothing is published until approved in /admin/pfp-review.
 */
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { eq } from 'drizzle-orm';
import sharp from 'sharp';

import { db } from '@/core/db';
import { pfpImage, pfpImageTag, pfpSet, pfpTag } from '@/config/db/schema.sqlite';
import { ensureTags, TAG_VOCAB } from '@/shared/models/pfp';

type Item = {
  file: string;
  type?: 'pfp' | 'banner' | 'icon';
  prompt?: string;
  tags: string[];
  alt?: string;
  set?: { slug: string; title: string; kind?: 'profile' | 'matching'; role?: string };
};

const OUT_DIR = path.resolve('public/pfp');
const SIZE: Record<string, [number, number]> = { pfp: [1024, 1024], icon: [1024, 1024], banner: [1360, 544] };

const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/**
 * Main color + 3-color palette: pixels of a 24×24 thumbnail are grouped into 12 hue
 * bins (plus one "neutral" bin for grey/black/white), weighted by saturation × value,
 * so a small vivid accent beats a large dull background only when it is truly vivid.
 */
async function colors(buf: Buffer) {
  const { data } = await sharp(buf).resize(24, 24, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const bins = Array.from({ length: 13 }, () => ({ w: 0, r: 0, g: 0, b: 0, n: 0 }));
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const v = max / 255;
    const sat = max ? (max - min) / max : 0;
    let bin = 12;
    let w = 0.15;
    if (sat > 0.22 && v > 0.18) {
      const d = max - min;
      let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = (h * 60 + 360) % 360;
      bin = Math.floor(h / 30);
      w = sat * v;
    }
    const x = bins[bin];
    x.w += w; x.r += r; x.g += g; x.b += b; x.n++;
  }
  const ranked = bins.filter((x) => x.n).sort((a, b) => b.w - a.w);
  const avg = (x: (typeof bins)[number]) => hex(x.r / x.n, x.g / x.n, x.b / x.n);
  const palette = ranked.slice(0, 3).map(avg);
  while (palette.length < 3) palette.push(palette[0] ?? '#000000');
  return { main: palette[0], palette };
}

async function main() {
  const manifestPath = process.argv[2];
  const dry = process.argv.includes('--dry-run');
  if (!manifestPath) throw new Error('usage: pfp-import.ts <manifest.json> [--dry-run]');
  const dir = path.dirname(path.resolve(manifestPath));
  const m = JSON.parse(readFileSync(manifestPath, 'utf8')) as { batch: string; model?: string; costPerImageUsd?: number; items: Item[] };
  if (!m.batch || !Array.isArray(m.items)) throw new Error('manifest needs "batch" and "items"');

  await ensureTags();
  const tagRows = (await db().select().from(pfpTag)) as Array<{ id: number; slug: string; dimension: string }>;
  const tagBySlug = new Map(tagRows.map((t) => [t.slug, t]));
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

  const pick = (tags: string[], dim: string, fallback: string) => tags.find((t) => TAG_VOCAB[dim].includes(t)) ?? fallback;
  let ok = 0;
  const problems: string[] = [];

  for (const [n, item] of m.items.entries()) {
    const src = path.resolve(dir, item.file);
    if (!existsSync(src)) {
      problems.push(`#${n} missing file ${item.file}`);
      continue;
    }
    const unknown = item.tags.filter((t) => !tagBySlug.has(t));
    if (unknown.length) problems.push(`#${n} unknown tags skipped: ${unknown.join(', ')}`);
    const type = item.type ?? 'pfp';
    const [w, h] = SIZE[type];
    const webp = await sharp(readFileSync(src)).resize(w, h, { fit: 'cover', position: 'attention' }).webp({ quality: 88 }).toBuffer();
    const { main, palette } = await colors(webp);
    const base = [pick(item.tags, 'subject', 'art'), pick(item.tags, 'style', 'anime'), pick(item.tags, 'mood', 'mood'), pick(item.tags, 'color', 'color')].join('-');
    if (dry) {
      console.log(`[dry] ${item.file} → ${base}-<id>.webp ${type} ${main} tags=${item.tags.join(',')}`);
      ok++;
      continue;
    }

    let setId: number | null = null;
    if (item.set?.slug) {
      const found = await db().select().from(pfpSet).where(eq(pfpSet.slug, item.set.slug));
      setId = found[0]?.id ?? (await db().insert(pfpSet).values({ slug: item.set.slug, title: item.set.title, kind: item.set.kind ?? 'profile', mainColor: main }).returning())[0].id;
    }

    // insert first to get the id, then name the file after it (spec: readable file names, no random strings)
    const tmpSlug = `${base}-tmp-${Date.now()}-${n}`;
    const [row] = await db()
      .insert(pfpImage)
      .values({
        slug: tmpSlug,
        type,
        status: 'review',
        source: 'ai_internal',
        batch: m.batch,
        prompt: item.prompt ?? '',
        model: m.model ?? '',
        costMicros: Math.round((m.costPerImageUsd ?? 0) * 1e6),
        width: w,
        height: h,
        bytes: webp.length,
        mainColor: main,
        palette: JSON.stringify(palette),
        fileKey: '',
        altEn: (item.alt ?? '').slice(0, 160),
        setId,
        setRole: item.set?.role ?? '',
      })
      .returning();
    const slug = `${base}-${row.id}`;
    const file = path.join(OUT_DIR, `${slug}.webp`);
    await sharp(webp).toFile(file);
    await db().update(pfpImage).set({ slug, fileKey: `/pfp/${slug}.webp`, bytes: statSync(file).size }).where(eq(pfpImage.id, row.id));
    const tagIds = [...new Set(item.tags.filter((t) => tagBySlug.has(t)).map((t) => tagBySlug.get(t)!.id))];
    if (tagIds.length) await db().insert(pfpImageTag).values(tagIds.map((tagId) => ({ imageId: row.id, tagId })));
    ok++;
  }

  console.log(`${dry ? 'checked' : 'imported'} ${ok}/${m.items.length} images into batch ${m.batch} (status: review)`);
  if (problems.length) console.log('problems:\n  ' + problems.join('\n  '));
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
