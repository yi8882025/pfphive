// Make the R2 width variants for gallery files (keep in sync with src/shared/pfp/r2-image.ts):
//   node scripts/pfp-thumbs.mjs [inDir=public/pfp] [outDir=work/thumbs]
//   public/pfp/x.webp -> work/thumbs/w256/x.webp, w512/, w768/ (banners: w480, w960)
// Existing outputs are skipped. Upload with deploy/self-host/sync-images-r2.sh.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [inDir = 'public/pfp', outDir = 'work/thumbs'] = process.argv.slice(2);
const VARIANTS = { pfp: [256, 512, 768], banner: [480, 960] };
let made = 0;
for (const f of fs.readdirSync(inDir).filter((x) => x.endsWith('.webp'))) {
  const src = path.join(inDir, f);
  const m = await sharp(src).metadata();
  const widths = (m.width / m.height > 1.5 ? VARIANTS.banner : VARIANTS.pfp).filter((w) => w < m.width);
  for (const w of widths) {
    const out = path.join(outDir, `w${w}`, f);
    if (fs.existsSync(out)) continue;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await sharp(src).resize({ width: w }).webp({ quality: 78 }).toFile(out);
    made++;
  }
}
console.log(`thumbs made ${made}`);
