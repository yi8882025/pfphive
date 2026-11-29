/**
 * Clothes color changer: one garment photo, up to six target colours, one
 * generated image per colour.
 *
 * The client sends only a source (its own finished image or its own
 * upload), colours as hex codes or its own swatch uploads, the print option
 * and the processing mode. The server builds the prompt, and after the
 * model has drawn the new colour it calibrates the fabric towards the
 * target (src/shared/services/recolor.ts). Tested 2026-10-06 on GPT Image
 * 2.5 ext 1K: with the output ratio equal to the input ratio the outline
 * stays in place (overlap 94–100%); the model's own colour was 4–15 ΔE off
 * the target (textured fabric darker) and about 0.3 ΔE after calibration.
 */

export const RECOLOR_SCENE = 'apparel-recolor';

export const recolorLimits = {
  maxColors: 6,
};

// preset colours shown as chips; names come from apparel.recolor.presets
export const recolorPresets = [
  { id: 'black', hex: '#1A1A1A' },
  { id: 'white', hex: '#F4F2EE' },
  { id: 'navy', hex: '#1F2A44' },
  { id: 'camel', hex: '#B5885A' },
  { id: 'burgundy', hex: '#6D1F2C' },
  { id: 'forest', hex: '#2F4A36' },
  { id: 'sage', hex: '#9CAF88' },
  { id: 'dusty_rose', hex: '#C9A0A0' },
  { id: 'light_gray', hex: '#C8C8C6' },
  { id: 'charcoal', hex: '#3C3C3E' },
  { id: 'cream', hex: '#EFE6D2' },
  { id: 'sky', hex: '#9CC3E0' },
] as const;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

/**
 * The model prompt. A swatch is sent as the second image. The hex code in
 * the prompt did not appear as text in the 2026-10-06 tests; calibration
 * corrects the colour afterwards either way.
 */
export function buildRecolorPrompt({
  hex,
  swatch,
  keepPrint,
}: {
  hex: string;
  swatch: boolean;
  keepPrint: boolean;
}) {
  const target = swatch
    ? 'the color shown in the second image'
    : `the color with the hex code ${hex.toUpperCase()}`;
  return [
    'This is a precise recolor edit of an existing product photo, not a new photo.',
    `Change the color of the garment's main fabric in the first image to ${target}.`,
    swatch
      ? 'The second image is a flat swatch of the target color; use only its color, nothing else from it.'
      : '',
    'The result must line up with the first image exactly, so the two could be overlaid: the identical garment outline, size and position in the frame, the same neckline, collar, sleeve length and hem.',
    'Keep every fold, crease and wrinkle where it is, and keep the fabric texture, weave or knit and sheen.',
    keepPrint
      ? 'Keep stitching, seams, buttons, zips and other hardware, labels, and any print, pattern or logo in their original colors.'
      : 'Keep stitching, seams, buttons, zips and other hardware and labels in their original colors; recolor any print or pattern on the fabric together with the fabric, keeping its shapes.',
    'Keep the background, framing and camera angle unchanged. Do not add any text.',
    'Keep the lighting: shadows on the fabric become darker shades of the new color and highlights become lighter shades of it.',
    "For woven, textured or two-tone fabric, keep the contrast between the threads and make the overall color, seen from arm's length, match the target color.",
  ]
    .filter(Boolean)
    .join(' ');
}
