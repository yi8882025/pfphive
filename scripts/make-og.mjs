// Builds public/og.jpg (1200x630) from gallery images. Run from the project root:
//   node scripts/make-og.mjs
import sharp from 'sharp';

const pics = [
  'girl-anime-cute-pink-13', 'boy-cyberpunk-cool-purple-178', 'boy-anime-dark-purple-41',
  'boy-chibi-cute-pink-164', 'angel-anime-dreamy-white-37', 'boy-anime-cool-red-6',
];
const D = 196, GAP = 26, X0 = 560, Y0 = 102;
const circle = Buffer.from(`<svg width="${D}" height="${D}"><circle cx="${D / 2}" cy="${D / 2}" r="${D / 2}"/></svg>`);

const tiles = await Promise.all(pics.map(async (p, i) => {
  const img = await sharp(`public/pfp/${p}.webp`).resize(D, D).composite([{ input: circle, blend: 'dest-in' }]).png().toBuffer();
  const col = i % 3, row = Math.floor(i / 3);
  return { input: img, left: X0 + col * (D + GAP) + (row ? 40 : 0), top: Y0 + row * (D + GAP) + 10 };
}));

const rings = tiles.map((t) =>
  `<circle cx="${t.left + D / 2}" cy="${t.top + D / 2}" r="${D / 2 + 6}" fill="none" stroke="url(#ring)" stroke-width="6"/>`).join('');

const bg = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="g1" cx="78%" cy="45%" r="60%"><stop offset="0" stop-color="#7c3aed" stop-opacity=".55"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2" cx="5%" cy="100%" r="55%"><stop offset="0" stop-color="#ec4899" stop-opacity=".35"/><stop offset="1" stop-color="#ec4899" stop-opacity="0"/></radialGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c084fc"/><stop offset="1" stop-color="#f472b6"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#0d0819"/>
  <rect width="1200" height="630" fill="url(#g1)"/><rect width="1200" height="630" fill="url(#g2)"/>
  ${rings}
  <g font-family="Helvetica Neue, Helvetica, Arial, sans-serif" fill="#fff">
    <text x="64" y="132" font-size="40" font-weight="800" fill="#c084fc">PFPHive</text>
    <text x="64" y="236" font-size="58" font-weight="800">Free Discord</text>
    <text x="64" y="304" font-size="58" font-weight="800">PFPs, banners</text>
    <text x="64" y="372" font-size="58" font-weight="800">&amp; matching sets</text>
    <text x="64" y="452" font-size="27" fill="#d8ccf0">Original art · free download</text>
    <text x="64" y="490" font-size="27" fill="#d8ccf0">No sign-up · no watermark</text>
    <text x="64" y="568" font-size="24" font-weight="700" fill="#a78bfa">pfphive.com</text>
  </g>
</svg>`);

await sharp(bg).composite(tiles).jpeg({ quality: 86, mozjpeg: true }).toFile('public/og.jpg');
console.log('public/og.jpg written');
