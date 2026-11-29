/** Recompose existing public samples only. No image generation, customer files or network. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { shotExamples } from '../src/config/apparel-examples';

async function main() {
  const output = 'docs/listing-kit/images';
  const examplesText = JSON.parse(
    await readFile('src/config/locale/messages/en/pages/examples.json', 'utf8')
  );
  const apparelText = JSON.parse(
    await readFile('src/config/locale/messages/en/apparel.json', 'utf8')
  );
  const escape = (s: string) =>
    s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  function lines(text: string, max = 122) {
    const result: string[] = [];
    let current = '';
    for (const word of text.split(/\s+/)) {
      if (current && `${current} ${word}`.length > max) {
        result.push(current);
        current = '';
      }
      current += (current ? ' ' : '') + word;
    }
    if (current) result.push(current);
    return result;
  }
  await mkdir(output, { recursive: true });
  const manifest = [];
  for (const [i, example] of shotExamples([
    'V1',
    'V2',
    'V4',
    'D14G',
    'D15G',
  ]).entries()) {
    const note =
      example.batch === 'v3'
        ? examplesText.v3.cases[example.id].note
        : apparelText.example.notes[example.note!];
    if (!note) throw new Error(`Missing difference note: ${example.id}`);
    const noteLines = lines(note);
    if (noteLines.length > 5) throw new Error('Caption does not fit');
    const canvas = `<svg width="1600" height="1200" xmlns="http://www.w3.org/2000/svg">
  <rect width="1600" height="1200" fill="#F6F2EB"/>
  <g font-family="Arial, sans-serif" fill="#29231F">
    <text x="70" y="65" font-size="22" fill="#A45238">GHOST MANNEQUIN TOOL · ${example.id}</text>
    <text x="70" y="125" font-size="42">${escape(example.garment)}</text>
    <text x="70" y="172" font-size="25">AI-generated sample original → generated ghost mannequin</text>
    <text x="70" y="223" font-size="20">ORIGINAL SAMPLE</text><text x="830" y="223" font-size="20">GENERATED RESULT · ${example.resolution}</text>
    <text x="70" y="935" font-size="23">Visible differences · inspect before using a result</text>
    ${noteLines.map((line, n) => `<text x="70" y="${978 + n * 31}" font-size="22">${escape(line)}</text>`).join('')}
    <text x="70" y="1170" font-size="19" fill="#70645B">Public sample, not a customer result · ghostmannequintool.com/examples · Full notes included</text>
  </g></svg>`;
    const [before, after] = await Promise.all(
      [example.before, example.after].map((src) =>
        sharp(`public${src}`)
          .resize(700, 650, { fit: 'contain', background: '#F6F2EB' })
          .png()
          .toBuffer()
      )
    );
    const filename = `${String(i + 1).padStart(2, '0')}-${example.id.toLowerCase()}.png`;
    await sharp(Buffer.from(canvas))
      .composite([
        { input: before, left: 70, top: 245 },
        { input: after, left: 830, top: 245 },
      ])
      .png()
      .toFile(`${output}/${filename}`);
    manifest.push({
      file: `images/${filename}`,
      case: example.id,
      source: example.before,
      result: example.after,
      note,
      disclosure: 'AI-generated sample original; not a customer result.',
      alt: `${example.garment}: AI sample input and generated ghost mannequin. ${note}`,
      dimensions: '1600x1200',
      changes:
        'Resized with contain; no retouching or garment changes applied during layout.',
    });
  }
  await writeFile(
    'docs/listing-kit/images.json',
    JSON.stringify(manifest, null, 2) + '\n'
  );
  console.log(`Prepared ${manifest.length} annotated sample images`);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
