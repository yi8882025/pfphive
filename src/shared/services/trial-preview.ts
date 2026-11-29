import sharp from 'sharp';

// Vector lettering avoids relying on system fonts in the serverless image runtime.
const glyphs: Record<string, string> = {
  G: 'M6 1H2L1 2V6L2 7H6V4H4',
  H: 'M1 0V7M6 0V7M1 3.5H6',
  O: 'M2 0H5L6 1V6L5 7H2L1 6V1Z',
  S: 'M6 0H2L1 1V3L2 3.5H5L6 4V6L5 7H1',
  T: 'M0 0H7M3.5 0V7',
  M: 'M1 7V0L3.5 4L6 0V7',
  A: 'M0 7L3.5 0L7 7M1.5 4.5H5.5',
  N: 'M1 7V0L6 7V0',
  E: 'M6 0H1V7H6M1 3.5H5',
  Q: 'M2 0H5L6 1V6L5 7H2L1 6V1ZM4 5L7 8',
  U: 'M1 0V6L2 7H5L6 6V0',
  I: 'M1 0H6M3.5 0V7M1 7H6',
  L: 'M1 0V7H6',
};

/** Burn a repeated diagonal brand watermark into pixels; the clean file is retained privately. */
export async function createTrialPreview(source: Buffer): Promise<Buffer> {
  const image = sharp(source);
  const { width, height } = await image.metadata();
  if (!width || !height) throw new Error('Invalid preview image');
  const letters = [...'GHOST MANNEQUIN TOOL']
    .map((letter, i) =>
      glyphs[letter]
        ? `<path d="${glyphs[letter]}" transform="translate(${i * 9} 0)"/>`
        : ''
    )
    .join('');
  const svg =
    Buffer.from(`<svg width="${width}" height="${height}" viewBox="0 0 1000 1000" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="watermark" width="500" height="210" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)">
      <g transform="translate(12 80) scale(2.6)" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <g stroke="#fff" stroke-width="1.2" opacity=".48">${letters}</g>
        <g stroke="#39414a" stroke-width=".55" opacity=".32">${letters}</g>
      </g>
    </pattern></defs><rect width="1000" height="1000" fill="url(#watermark)"/>
  </svg>`);
  return image
    .composite([{ input: svg }])
    .jpeg({ quality: 90 })
    .toBuffer();
}
