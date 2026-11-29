/** Offline only: inspect pairs or publish WebP copies and unretouched detail crops.
 * node scripts/prepare-examples-v3.cjs review | publish
 * Full originals/results stay in .examples-cache/v3. No paid calls.
 */
const fs = require('node:fs');
const sharp = require('sharp');
const cache = '.examples-cache/v3';
// Fractions of each source image, square crops; source and result have different framing.
const crops = {
  V1: [
    [0.32, 0.12, 0.36],
    [0.32, 0.04, 0.36],
  ],
  V2: [
    [0.29, 0.12, 0.42],
    [0.29, 0.06, 0.42],
  ],
  V3: [
    [0.26, 0.02, 0.46],
    [0.27, 0.05, 0.46],
  ],
  V4: [
    [0.27, 0.24, 0.46],
    [0.27, 0.24, 0.46],
  ],
  V5: [
    [0.38, 0.18, 0.2],
    [0.35, 0.24, 0.32],
  ],
  V6: [
    [0.38, 0.22, 0.23],
    [0.4, 0.25, 0.27],
  ],
  V7: [
    [0.27, 0.15, 0.46],
    [0.27, 0.12, 0.46],
  ],
  V8: [
    [0.25, 0.09, 0.5],
    [0.25, 0.05, 0.5],
  ],
};
(async () => {
  const calls = JSON.parse(fs.readFileSync(`${cache}/calls.json`));
  const out = 'public/examples/v3';
  if (process.argv[2] === 'publish') fs.mkdirSync(out, { recursive: true });
  const manifest = [];
  for (const [id, regions] of Object.entries(crops)) {
    const pair = ['input', 'ghost'].map((step) =>
      calls.find((c) => c.id === id && c.step === step && c.file)
    );
    if (pair.some((c) => !c)) {
      if (process.argv[2] === 'publish') throw Error(`Missing ${id}`);
      continue;
    }
    const composite = await Promise.all(
      pair.map(async (c, i) => ({
        input: await sharp(c.file).resize(800, 800).toBuffer(),
        left: i * 800,
        top: 0,
      }))
    );
    await sharp({
      create: { width: 1600, height: 800, channels: 3, background: '#eee' },
    })
      .composite(composite)
      .jpeg()
      .toFile(`${cache}/${id}-review.jpg`);
    const detailComposite = [];
    for (const [i, c] of pair.entries()) {
      const meta = await sharp(c.file).metadata(),
        [x, y, size] = regions[i];
      const box = {
        left: Math.round(x * meta.width),
        top: Math.round(y * meta.height),
        width: Math.round(size * meta.width),
        height: Math.round(size * meta.height),
      };
      const detail = await sharp(c.file)
        .extract(box)
        .resize(640, 640)
        .webp({ quality: 90 })
        .toBuffer();
      detailComposite.push({ input: detail, left: i * 640, top: 0 });
      if (process.argv[2] === 'publish') {
        const file = `${out}/${id.toLowerCase()}-${c.step}.webp`;
        await sharp(c.file)
          .resize(1024, 1024, { fit: 'inside' })
          .webp({ quality: 88 })
          .toFile(file);
        fs.writeFileSync(file.replace('.webp', '-detail.webp'), detail);
        manifest.push({
          id,
          step: c.step,
          attempt: c.attempt,
          source: c.file,
          sourceWidth: meta.width,
          sourceHeight: meta.height,
          file,
          width: 1024,
          height: 1024,
          crop: box,
          detailWidth: 640,
          detailHeight: 640,
        });
      }
    }
    await sharp({
      create: { width: 1280, height: 640, channels: 3, background: '#eee' },
    })
      .composite(detailComposite)
      .jpeg()
      .toFile(`${cache}/${id}-detail-review.jpg`);
  }
  if (process.argv[2] === 'publish')
    fs.writeFileSync(
      'docs/examples/v3/assets.json',
      JSON.stringify(manifest, null, 2) + '\n'
    );
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
