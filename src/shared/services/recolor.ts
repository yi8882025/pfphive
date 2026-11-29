import sharp from 'sharp';

import {
  AspectRatio,
  aspectRatios,
  canvasSize,
  output,
} from '@/config/apparel';

/**
 * Colour work for the clothes color changer, all done locally with sharp:
 * no extra model calls.
 *
 * - prepareRecolorSource: pads an upload to the nearest supported ratio,
 *   so the model keeps the composition (a 1:1 photo sent as 4:5 was
 *   redrawn with a different outline in the 2026-10-06 tests).
 * - swatchColor: the target colour of a swatch photo.
 * - calibrateRecolor: moves the recoloured fabric to the target colour.
 *   The model's own colour was 4–15 ΔE off (textured fabric darker); after
 *   this step it was about 0.3 ΔE. It only runs on a light, plain
 *   background, where the garment can be told apart from it.
 */

type Lab = [number, number, number];

const toLinear = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  toLinear[i] = c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92;
}

const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);

export function rgbToLab(r: number, g: number, b: number): Lab {
  const R = toLinear[r];
  const G = toLinear[g];
  const B = toLinear[b];
  const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047);
  const y = f(R * 0.2126 + G * 0.7152 + B * 0.0722);
  const z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const toByte = (c: number) => {
  const v = c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
};

export function labToRgb([L, a, b]: Lab): [number, number, number] {
  const y = (L + 16) / 116;
  const x = a / 500 + y;
  const z = y - b / 200;
  const inv = (v: number) =>
    v ** 3 > 0.008856 ? v ** 3 : (v - 16 / 116) / 7.787;
  const X = inv(x) * 0.95047;
  const Y = inv(y);
  const Z = inv(z) * 1.08883;
  return [
    toByte(X * 3.2406 + Y * -1.5372 + Z * -0.4986),
    toByte(X * -0.9689 + Y * 1.8758 + Z * 0.0415),
    toByte(X * 0.0557 + Y * -0.204 + Z * 1.057),
  ];
}

export function hexToLab(hex: string): Lab {
  const n = parseInt(hex.slice(1), 16);
  return rgbToLab((n >> 16) & 255, (n >> 8) & 255, n & 255);
}

const distance = (p: Lab, q: Lab) =>
  Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

const median = (values: number[]) => {
  const sorted = [...values].sort((x, y) => x - y);
  return sorted[sorted.length >> 1] ?? 0;
};

async function raw(image: Buffer) {
  const { data, info } = await sharp(image)
    .flatten({ background: '#ffffff' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

// median colour of the outermost pixel ring
function borderColor(data: Buffer, w: number, h: number) {
  const r: number[] = [];
  const g: number[] = [];
  const b: number[] = [];
  const add = (p: number) => {
    r.push(data[p * 3]);
    g.push(data[p * 3 + 1]);
    b.push(data[p * 3 + 2]);
  };
  for (let x = 0; x < w; x++) {
    add(x);
    add((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    add(y * w);
    add(y * w + w - 1);
  }
  return [median(r), median(g), median(b)] as [number, number, number];
}

// a plain light background: bright and nearly neutral
function isLight(rgb: [number, number, number]) {
  const [L, a, b] = rgbToLab(...rgb);
  return L >= 80 && Math.hypot(a, b) <= 12;
}

export function nearestRatio(width: number, height: number): AspectRatio {
  const r = Math.log(width / height);
  return aspectRatios.reduce((best, ratio) => {
    const [w, h] = ratio.split(':').map(Number);
    const [bw, bh] = best.split(':').map(Number);
    return Math.abs(r - Math.log(w / h)) < Math.abs(r - Math.log(bw / bh))
      ? ratio
      : best;
  });
}

/**
 * An uploaded photo made ready for recolouring: extended with its own
 * border colour to the nearest supported ratio and scaled to the output
 * canvas, so the result can be laid over it.
 */
export async function prepareRecolorSource(image: Buffer) {
  const { data, width, height } = await raw(image);
  const border = borderColor(data, width, height);
  const aspectRatio = nearestRatio(width, height);
  const [rw, rh] = aspectRatio.split(':').map(Number);
  const targetW = Math.max(width, Math.round((height * rw) / rh));
  const targetH = Math.max(height, Math.round((width * rh) / rw));
  const padX = targetW - width;
  const padY = targetH - height;
  const canvas = canvasSize(aspectRatio);
  const body = await sharp(data, { raw: { width, height, channels: 3 } })
    .extend({
      left: padX >> 1,
      right: padX - (padX >> 1),
      top: padY >> 1,
      bottom: padY - (padY >> 1),
      background: { r: border[0], g: border[1], b: border[2] },
    })
    .resize({ ...canvas, fit: 'fill' })
    .jpeg({ quality: 95 })
    .toBuffer();
  return { body, aspectRatio, lightBackground: isLight(border) };
}

export async function hasLightBackground(image: Buffer) {
  const { data, width, height } = await raw(
    await sharp(image)
      .resize({ width: 512, height: 512, fit: 'inside' })
      .toBuffer()
  );
  return isLight(borderColor(data, width, height));
}

/** The colour of a swatch photo: the median of its central area. */
export async function swatchColor(image: Buffer) {
  const { data } = await sharp(image)
    .resize({ width: 200, height: 200, fit: 'cover' })
    .extract({ left: 50, top: 50, width: 100, height: 100 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const channels = [0, 1, 2].map((c) => {
    const values: number[] = [];
    for (let i = c; i < data.length; i += 3) values.push(data[i]);
    return median(values);
  });
  return `#${channels
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

export type CalibrationSkip =
  | 'background'
  | 'small'
  | 'multicolor'
  | 'near_background'
  | 'far';

/**
 * Shift the garment's main fabric towards the target colour. Pixels far
 * from the fabric's dominant colour (buttons, prints, hardware) and outside
 * its brightness range are left alone, with a soft falloff at the edges of
 * both ranges. Returns the image unchanged with a reason when the photo
 * does not allow a reliable correction.
 */
export async function calibrateRecolor(
  image: Buffer,
  hex: string,
  // the source's solid background colour: the model returns near-white
  // (251–255) noise there, so it is painted back exactly
  paint?: string
): Promise<{ body: Buffer; calibrated: boolean; skip?: CalibrationSkip }> {
  const { data, width: w, height: h } = await raw(image);
  const n = w * h;
  let painted = false;
  const encode = async (pixels: Buffer) =>
    sharp(pixels, { raw: { width: w, height: h, channels: 3 } })
      .jpeg({ quality: output.jpegQuality })
      .toBuffer();
  const unchanged = async (skip: CalibrationSkip) => ({
    body: painted ? await encode(data) : image,
    calibrated: false,
    skip,
  });

  const bg = borderColor(data, w, h);
  if (!isLight(bg)) return unchanged('background');

  // background: flood fill from the edges through pixels close to it
  const isBg = (p: number) =>
    Math.abs(data[p * 3] - bg[0]) <= 14 &&
    Math.abs(data[p * 3 + 1] - bg[1]) <= 14 &&
    Math.abs(data[p * 3 + 2] - bg[2]) <= 14;
  const background = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const push = (p: number) => {
    if (!background[p] && isBg(p)) {
      background[p] = 1;
      queue[tail++] = p;
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  if (paint) {
    const [pr, pg, pb] = [1, 3, 5].map((i) =>
      parseInt(paint.slice(i, i + 2), 16)
    );
    for (let p = 0; p < n; p++) {
      if (!background[p]) continue;
      data[p * 3] = pr;
      data[p * 3 + 1] = pg;
      data[p * 3 + 2] = pb;
    }
    painted = true;
  }
  const garmentCount = n - tail;
  if (garmentCount < n * 0.02) return unchanged('small');

  const target = hexToLab(hex);
  if (distance(target, rgbToLab(...bg)) < 12)
    return unchanged('near_background');

  // statistics on a sample of garment pixels
  const step = Math.max(1, Math.floor(garmentCount / 200_000));
  const sample: Lab[] = [];
  for (let p = 0, k = 0; p < n; p++) {
    if (background[p]) continue;
    if (k++ % step === 0)
      sample.push(rgbToLab(data[p * 3], data[p * 3 + 1], data[p * 3 + 2]));
  }
  const ma = median(sample.map((c) => c[1]));
  const mb = median(sample.map((c) => c[2]));
  const fabric = sample.filter((c) => Math.hypot(c[1] - ma, c[2] - mb) < 12);
  if (fabric.length < sample.length * 0.5) return unchanged('multicolor');

  const byL = fabric.map((c) => c[0]).sort((x, y) => x - y);
  const lowL = byL[Math.floor(byL.length * 0.02)];
  const highL = byL[Math.floor(byL.length * 0.98)];
  const mid = [...fabric]
    .sort((x, y) => x[0] - y[0])
    .slice(Math.floor(fabric.length * 0.4), Math.floor(fabric.length * 0.6));
  const current: Lab = [0, 1, 2].map(
    (k) => mid.reduce((s, c) => s + c[k], 0) / mid.length
  ) as Lab;
  const shift: Lab = [
    target[0] - current[0],
    target[1] - current[1],
    target[2] - current[2],
  ];
  // a gap this large means the model changed something other than the
  // fabric colour; correcting it would make that worse
  if (Math.hypot(...shift) > 40) return unchanged('far');

  const out = Buffer.from(data);
  for (let p = 0; p < n; p++) {
    if (background[p]) continue;
    const i = p * 3;
    const lab = rgbToLab(data[i], data[i + 1], data[i + 2]);
    const chroma = Math.hypot(lab[1] - ma, lab[2] - mb);
    const wc = chroma < 12 ? 1 : chroma < 20 ? (20 - chroma) / 8 : 0;
    if (!wc) continue;
    const outside =
      lab[0] < lowL ? lowL - lab[0] : lab[0] > highL ? lab[0] - highL : 0;
    const wl = outside < 8 ? 1 - outside / 8 : 0;
    const weight = wc * wl;
    if (!weight) continue;
    const [r, g, b] = labToRgb([
      lab[0] + shift[0] * weight,
      lab[1] + shift[1] * weight,
      lab[2] + shift[2] * weight,
    ]);
    out[i] = r;
    out[i + 1] = g;
    out[i + 2] = b;
  }
  return { body: await encode(out), calibrated: true };
}

/**
 * Turn the model output into the final file: the same canvas as the
 * source, then calibrated.
 */
export async function processRecolorResult(
  resultUrl: string,
  aspectRatio: AspectRatio,
  hex: string,
  paint?: string
) {
  const resp = await fetch(resultUrl);
  if (!resp.ok) throw new Error(`result download failed: ${resp.status}`);
  const { width, height } = canvasSize(aspectRatio);
  const resized = await sharp(Buffer.from(await resp.arrayBuffer()))
    .resize({ width, height, fit: 'fill' })
    .jpeg({ quality: output.jpegQuality })
    .toBuffer();
  const calibrated = await calibrateRecolor(resized, hex, paint);
  return {
    body: calibrated.body,
    ext: 'jpg' as const,
    contentType: 'image/jpeg',
    width,
    height,
    calibrated: calibrated.calibrated,
    calibrationSkip: calibrated.skip,
  };
}
