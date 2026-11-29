/** Offline comparison renderer; never issues provider requests. */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const dir = 'docs/mode-test';
const source = process.env.MODE_TEST_SOURCE || process.cwd();
const kinds = ['input', 'basic', 'standard', 'advanced'];
const composite = [];
const detail = [];
const dimensions = [];
for (let i = 1; i <= 6; i++) {
  for (let c = 0; c < 4; c++) {
    const kind = kinds[c];
    const file =
      kind === 'input'
        ? path.join(source, '.examples-cache', `p${i}-input.jpg`)
        : `.examples-cache/mode-test/p${i}-${kind}.png`;
    const meta = await sharp(file).metadata();
    dimensions.push({
      id: `p${i}`,
      kind,
      width: meta.width,
      height: meta.height,
    });
    const buffer = await sharp(file)
      .resize(320, 320, { fit: 'contain', background: 'white' })
      .webp({ quality: 82 })
      .toBuffer();
    composite.push({ input: buffer, left: c * 320, top: (i - 1) * 320 });
    for (const [part, top] of [
      ['neck', 0.015],
      ['texture', 0.4],
    ]) {
      const side = Math.floor(Math.min(meta.width, meta.height) * 0.28);
      // Collar is at the top of generated canvases, not 15% down.
      // These normalized crops compare corresponding areas at a common display size.
      const crop = await sharp(file)
        .extract({
          left: Math.floor((meta.width - side) / 2),
          top: Math.floor(meta.height * top),
          width: side,
          height: side,
        })
        .resize(384, 384)
        .webp({ quality: 90 })
        .toBuffer();
      fs.writeFileSync(`${dir}/p${i}-${kind}-${part}.webp`, crop);
      if (kind !== 'input')
        detail.push({
          input: await sharp(crop).resize(256, 256).toBuffer(),
          left: (c - 1) * 256 + (part === 'texture' ? 768 : 0),
          top: (i - 1) * 256,
        });
    }
  }
}
await sharp({
  create: { width: 1280, height: 1920, channels: 3, background: 'white' },
})
  .composite(composite)
  .webp({ quality: 84 })
  .toFile(`${dir}/comparison.webp`);
await sharp({
  create: { width: 1536, height: 1536, channels: 3, background: 'white' },
})
  .composite(detail)
  .webp({ quality: 90 })
  .toFile(`${dir}/details.webp`);
fs.writeFileSync(
  `${dir}/dimensions.json`,
  JSON.stringify(dimensions, null, 2) + '\n'
);
const rows = fs
  .readFileSync(`${dir}/costs.jsonl`, 'utf8')
  .trim()
  .split('\n')
  .map(JSON.parse)
  .filter((r) => r.status === 'completed');
const latest = [...new Map(rows.map((r) => [`${r.id}:${r.mode}`, r])).values()];
fs.writeFileSync(`${dir}/results.json`, JSON.stringify(latest, null, 2) + '\n');
