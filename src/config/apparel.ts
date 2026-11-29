/**
 * Apparel photo tools: ghost mannequin and flat lay.
 *
 * Everything the client may choose is listed here; the server rejects any
 * other value and builds the model prompt itself, so users never write
 * prompts and can never pick a model or change what an image costs.
 */

export type ProcessingMode = 'basic' | 'standard';

export type ApparelTool = 'ghost' | 'flatlay';
export type InputType = 'mannequin' | 'hanger' | 'flatlay' | 'worn';
// angle: a three-quarter view, turned about 45 degrees
export type View = 'front' | 'angle' | 'back';
export type Background = 'white' | 'lightgray' | 'wood' | 'linen';
export type AspectRatio = '1:1' | '4:5' | '3:4';
export type Padding = 'tight' | 'standard' | 'loose';

export interface ApparelSettings {
  inputType: InputType;
  view: View;
  background: Background;
  aspectRatio: AspectRatio;
  padding: Padding;
  shadow: boolean;
}

export interface ToolConfig {
  inputTypes: InputType[];
  views: View[];
  backgrounds: Background[];
  defaults: ApparelSettings;
  // credits charged per generated image
  creditsPerImage: number;
}

export const toolConfigs: Record<ApparelTool, ToolConfig> = {
  ghost: {
    inputTypes: ['mannequin', 'hanger', 'flatlay', 'worn'],
    views: ['front', 'angle', 'back'],
    backgrounds: ['white', 'lightgray'],
    defaults: {
      inputType: 'mannequin',
      view: 'front',
      background: 'white',
      aspectRatio: '1:1',
      padding: 'standard',
      shadow: false,
    },
    creditsPerImage: 1,
  },
  flatlay: {
    inputTypes: ['mannequin', 'hanger', 'worn'],
    views: ['front'],
    backgrounds: ['white', 'lightgray', 'wood', 'linen'],
    defaults: {
      inputType: 'mannequin',
      view: 'front',
      background: 'white',
      aspectRatio: '1:1',
      padding: 'standard',
      shadow: true,
    },
    creditsPerImage: 1,
  },
};

export const aspectRatios: AspectRatio[] = ['1:1', '4:5', '3:4'];
export const paddings: Padding[] = ['tight', 'standard', 'loose'];

// share of the canvas the garment may occupy
export const paddingFill: Record<Padding, number> = {
  tight: 0.9,
  standard: 0.85,
  loose: 0.75,
};

// solid backgrounds are applied in post-processing; textured ones come from
// the model and are only cropped to the chosen ratio
export const solidBackgrounds: Partial<Record<Background, string>> = {
  white: '#ffffff',
  lightgray: '#f2f2f2',
};

export const batchUpload = { maxFiles: 10 };

export const upload = {
  maxBytes: 15 * 1024 * 1024,
  minShortSide: 800,
  mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
};

// 2048 px on the short edge: 1:1 is 2048x2048, 4:5 is 2048x2560 and 3:4 is
// 2048x2731, so every ratio meets Etsy's 2000 px minimum and Shopify's 2048
export const output = {
  shortEdge: 2048,
  jpegQuality: 92,
};

/**
 * Model settings. GPT Image 2.5 through APIMart's flat-price "ext" route:
 * one price per delivered image at 1K, reference photos free. Measured on
 * 2026-10-02: 1K $0.0085, 2K $0.014; the token-priced route costs at least
 * $0.0124 even at low quality, because every input photo counts as 1024
 * image tokens. The real cost of each task comes back from APIMart and goes
 * in the ledger; apiCostUsd is the estimate stored when a job starts.
 */
export const models = {
  edit: {
    provider: 'apimart',
    model: 'gpt-image-2.5-ext',
    // sunburst keeps the subject closest to the photo; flare is faster
    version: 'sunburst',
    resolution: '1K',
    apiCostUsd: 0.0085,
  },
};

// Estimates for admin reporting; no charges are made in yuan.
export const CNY_PER_USD = 7.1;
export const STANDARD_API_COST_USD = 0.03;

/** Server-owned model parameters and charge; clients choose only the mode name. */
export const processingModes = {
  basic: { ...models.edit, creditsPerImage: 1 },
  standard: {
    ...models.edit,
    resolution: '2K',
    creditsPerImage: 2,
    apiCostUsd: STANDARD_API_COST_USD,
  },
} satisfies Record<
  ProcessingMode,
  typeof models.edit & { creditsPerImage: number }
>;

export function parseProcessingMode(value: unknown): ProcessingMode | null {
  // Old clients may omit the field; all new requests use Standard.
  if (value === undefined) return 'standard';
  return value === 'standard' ? value : null;
}

export const APIMART_BASE_URL = 'https://api.apimart.ai/v1';

// optional extra photos of the same garment, sent with the main photo
export type ReferenceKind = 'collar' | 'angle';
export const referenceKinds: ReferenceKind[] = ['collar', 'angle'];

// Conservative revenue estimate at the cheapest current pack ($14.99 / 300).
export const revenuePerCreditUsd = 14.99 / 300;

export function canvasSize(aspectRatio: AspectRatio) {
  const [w, h] = aspectRatio.split(':').map(Number);
  const short = output.shortEdge;
  return w <= h
    ? { width: short, height: Math.round((short * h) / w) }
    : { width: Math.round((short * w) / h), height: short };
}

// generation rate limit per user
export const rateLimit = {
  windowMinutes: 10,
  maxGenerations: 20,
  paidMaxGenerations: 200,
};

// signed URL lifetimes
export const signedUrlSeconds = {
  providerInput: 60 * 60,
  preview: 10 * 60,
};

// "blank, unbranded" and the plain inner back below keep the model from
// inventing a neck label where the photo hides the inside of the neck.
// Naming labels, lettering or text, even to forbid them, makes it draw
// one, so these words only appear when the seller sends a collar photo.
// Tested 2026-10-01 on nano-banana (polo on a mannequin, ghost: labelled
// 5/5 before, 0/10 after) and kept for GPT Image 2.5, where a pink knit
// sweater on a mannequin came out clean (2026-10-02).
const KEEP_GARMENT =
  'Keep the garment identical to the photo: the same cut, length, fit, color, fabric, texture, print, stitching, buttons, zips, pockets and proportions. Do not add, remove, move or redesign any detail. Preserve the original silhouette and ease instead of making the waist more fitted. For details visible in the requested view, count the visible fasteners and preserve that count; keep the exact outline of every pocket and the length of every zipper relative to its surrounding panel. Keep fine stripe spacing and embroidery geometry rather than regularising them. Treat prints and embroidery as fixed artwork: count the visible shapes, flower petals and leaves in the actual reference image and preserve those counts and their arrangement, even when the motif is unusual. Do not simplify decorations into a more conventional design. Apart from what the photos show, the garment is a blank, unbranded piece: every other part of it is plain, unmarked fabric.';

// without this the model sometimes lays the garment face down and draws
// its back (a buttoned denim jacket from a worn photo, 2026-10-01)
const FRONT_UP =
  'Lay it front side up: show the same side of the garment that faces the camera in the photo, with all of its front details in the same places.';

// sleeves were cut off on wood and linen flat lays, where the result is
// cropped rather than padded
const IN_FRAME =
  'The whole garment, including both sleeves and the hem, fits inside the frame with clear empty space on every side, centered.';

const NO_EXTRAS =
  'No mannequin, no hanger, no stand, no people, no props, no watermark.';

const PLAIN_INNER_BACK =
  'the neck opening shows only the inside of the same garment: the back panel of the same fabric and color, as smooth and plain as the outside, without any seams, tape or details.';

// hanger and flat lay photos often show the inside of the back neck; the
// plain wording above removed a real label there (2026-10-02)
const VISIBLE_INNER_BACK =
  'the neck opening shows the inside of the back neck exactly as the photo shows it, with the same fabric, seams and anything sewn there; any part of it the photo does not show is the same fabric and color, smooth and plain.';

const COLLAR_INNER_BACK =
  'the neck opening shows the inside of the back neck exactly as it looks in the close-up of the collar: the same fabric, seams and tape, and a label only if the close-up shows one, with the same shape, color and position.';

// no hex codes here: the model can paint them into the image as text, and
// solid colours are set exactly in post-processing anyway
const backgroundWords: Record<Background, string> = {
  white:
    'a seamless plain pure white background, with no floor, no backdrop edge and no gradient',
  // painted light gray afterwards: asked for directly, the model's grays
  // drift towards blue and gradient (2026-10-02)
  lightgray:
    'a seamless plain pure white background, with no floor, no backdrop edge and no gradient',
  wood: 'a light natural wood surface',
  linen: 'a light beige linen fabric surface',
};

const ghostInput: Partial<Record<InputType, string>> = {
  mannequin:
    'Remove the mannequin completely, including its neck, shoulders, arms and stand.',
  hanger:
    'Remove the hanger and its hook completely and give the shoulders a natural rounded shape.',
  flatlay:
    'The garment is photographed lying flat; give it a natural 3D shape as if it were worn, keeping its outline and details.',
  // sellers often start from supplier photos of a person wearing the
  // clothes; tested 2026-10-07 on a child's two-piece set with a
  // promotional sticker: person and sticker gone, both pieces kept
  worn: 'The garment is photographed being worn by a person: remove the person entirely, including the face, hair, skin, hands, legs and shoes, and keep only the clothing with the same worn 3D shape, as if worn by an invisible body. If several pieces are worn together, for example a top and trousers, keep all of them together in the same arrangement. Leave out anything added on top of the photo that is not part of the garment, such as stickers, badges or promotional graphics.',
};

const flatlayInput: Partial<Record<InputType, string>> = {
  mannequin: 'Remove the mannequin completely.',
  hanger: 'Remove the hanger and its hook completely.',
  worn: 'Remove the person entirely and keep only the garment.',
};

const ghostView: Record<View, string> = {
  front: 'Front view, facing the camera straight on, both sides symmetrical.',
  angle:
    'A clearly turned three-quarter view, not a near-frontal view: rotate the garment 45 degrees to the left. Show a substantially foreshortened front panel and a clearly visible right side panel. The near shoulder and sleeve project forward; the far shoulder and sleeve recede behind the front. Keep the original cut and all visible front details in their original positions. Inspect the reference for breast pockets and hip pockets before turning: retain every opening that is still visible in the turned pose, including narrow welt pockets. Do not erase a front pocket to simplify the angle. Any surface the photos do not show is plain fabric of the same garment.',
  // The requested output view can differ from the side shown by the input.
  back: 'Show the garment from behind: the back panel faces the camera, with the back neckline closed and no inner neck area. Preserve any back details actually visible in the photos. If only the front is photographed, infer the unseen back as plain fabric of the same garment; do not copy front openings, chest decorations or front pockets onto the back.',
};

// how the extra photos are described; image 1 is always the main photo
const referenceWords: Record<ReferenceKind, string> = {
  collar: 'is a close-up of the inside of the collar of the same garment',
  angle:
    'shows the same garment from another angle; use it only to see details that the first image hides',
};

function referenceLines(refs: ReferenceKind[]) {
  return refs.map((kind, i) => `Image ${i + 2} ${referenceWords[kind]}.`);
}

/**
 * The model prompt. `refs` lists the extra photos sent after the main one,
 * in the same order as the image urls.
 */
export function buildPrompt(
  tool: ApparelTool,
  s: ApparelSettings,
  refs: ReferenceKind[] = []
): string {
  // a mannequin or a person hides the inside of the neck
  const innerBack = refs.includes('collar')
    ? COLLAR_INNER_BACK
    : s.inputType === 'hanger' || s.inputType === 'flatlay'
      ? VISIBLE_INNER_BACK
      : PLAIN_INNER_BACK;

  if (tool === 'ghost') {
    const neck =
      s.view === 'back'
        ? ''
        : s.inputType === 'mannequin'
          ? `Where the mannequin was, ${innerBack}`
          : s.inputType === 'worn'
            ? `Where the person's neck was, ${innerBack}`
            : `${innerBack.charAt(0).toUpperCase()}${innerBack.slice(1)}`;
    return [
      'Turn the first image into a professional e-commerce ghost mannequin (invisible mannequin) product photo of the same garment.',
      ...referenceLines(refs),
      KEEP_GARMENT,
      'Show the garment as if worn by an invisible body, with natural 3D volume and soft, natural folds.',
      ghostInput[s.inputType],
      ghostView[s.view],
      neck,
      IN_FRAME,
      `Place it on ${backgroundWords[s.background]}, with no shadow.`,
      NO_EXTRAS,
      'Bright, even studio lighting, sharp focus, true-to-life color.',
    ]
      .filter(Boolean)
      .join(' ');
  }

  return [
    'Turn the first image into a professional top-down flat lay product photo of the same garment, photographed from directly above.',
    ...referenceLines(refs),
    KEEP_GARMENT,
    'Lay the garment neatly flat and symmetrical, with the sleeves arranged naturally.',
    FRONT_UP,
    flatlayInput[s.inputType],
    `${innerBack.charAt(0).toUpperCase()}${innerBack.slice(1)}`,
    IN_FRAME,
    `Place it on ${backgroundWords[s.background]}, ${
      s.shadow
        ? 'with a soft natural shadow under the garment'
        : 'with no shadow'
    }.`,
    NO_EXTRAS,
    'Bright, even studio lighting, sharp focus, true-to-life color.',
  ].join(' ');
}

/**
 * Validate client settings against the tool's allowed values.
 * Returns null when anything is outside the list.
 */
export function parseSettings(
  tool: ApparelTool,
  raw: Partial<ApparelSettings> | undefined
): ApparelSettings | null {
  const config = toolConfigs[tool];
  const s = { ...config.defaults, ...(raw || {}) };
  if (
    !config.inputTypes.includes(s.inputType) ||
    !config.views.includes(s.view) ||
    !config.backgrounds.includes(s.background) ||
    !aspectRatios.includes(s.aspectRatio) ||
    !paddings.includes(s.padding) ||
    typeof s.shadow !== 'boolean'
  ) {
    return null;
  }
  return {
    inputType: s.inputType,
    view: s.view,
    background: s.background,
    aspectRatio: s.aspectRatio,
    padding: s.padding,
    shadow: tool === 'flatlay' ? s.shadow : false,
  };
}

export function isApparelTool(value: unknown): value is ApparelTool {
  return value === 'ghost' || value === 'flatlay';
}
