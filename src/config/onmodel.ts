/**
 * AI fashion model (on-model photos): one garment image, up to four preset
 * models, one generated image per model.
 *
 * Users pick from our own model library only (public/models/<id>.jpg, made
 * with GPT Image 2.5 ext on 2026-10-07, all in the same plain white t-shirt,
 * beige trousers and sneakers on light gray). There is no upload of faces
 * or people, so the tool can't be used to dress a real person. The model
 * photo is sent as the second image, which keeps the same face and body
 * across a catalog. Tested 2026-10-07: blouse, rib-knit dress, oxford
 * shirt, herringbone blazer, printed t-shirt (child) and a leather jacket
 * straight from a mannequin photo kept their details; no refusals.
 *
 * No underwear, swimwear or sleepwear for any model, and children's models
 * get modest, neutral catalog poses.
 */

import type { AspectRatio } from './apparel';

export const ONMODEL_SCENE = 'apparel-onmodel';

export const onModelLimits = { maxModels: 4 };

export type ModelGender = 'female' | 'male';
export type ModelAge = 'kid' | '20s' | '35' | '55';
export type ModelBody = 'standard' | 'plus';

export interface PresetModel {
  id: string;
  gender: ModelGender;
  age: ModelAge;
  // children's models: years, for the prompt
  years?: number;
  body: ModelBody;
}

const adults = (prefix: 'w' | 'm', gender: ModelGender) =>
  (['20', '35', '55'] as const).flatMap((age) =>
    [1, 2, 3, 4].map(
      (n): PresetModel => ({
        id: `${prefix}${age}-${n}`,
        gender,
        age: age === '20' ? '20s' : age,
        body: 'standard',
      })
    )
  );

const kids = (prefix: 'g' | 'b', gender: ModelGender) =>
  [4, 7, 11].flatMap((years) =>
    [1, 2].map(
      (n): PresetModel => ({
        id: `${prefix}${years}-${n}`,
        gender,
        age: 'kid',
        years,
        body: 'standard',
      })
    )
  );

export const presetModels: PresetModel[] = [
  ...adults('w', 'female'),
  ...adults('m', 'male'),
  ...[1, 2].map(
    (n): PresetModel => ({
      id: `wp-${n}`,
      gender: 'female',
      age: '35',
      body: 'plus',
    })
  ),
  ...[1, 2].map(
    (n): PresetModel => ({
      id: `mp-${n}`,
      gender: 'male',
      age: '35',
      body: 'plus',
    })
  ),
  ...kids('g', 'female'),
  ...kids('b', 'male'),
];

export const modelImage = (id: string) => `/models/${id}.jpg`;

// 'auto': the image model works out which pieces the image shows (tested
// 2026-10-07: a kids' sweatshirt + jeans set, a single blouse and a
// jacket all came out right); 'set': several pieces worn together
export type GarmentKind =
  | 'auto'
  | 'top'
  | 'outerwear'
  | 'bottom'
  | 'dress'
  | 'set';
export const garmentKinds: GarmentKind[] = [
  'auto',
  'top',
  'outerwear',
  'bottom',
  'dress',
  'set',
];
export type Framing = 'full' | 'knee';
export const framings: Framing[] = ['full', 'knee'];
export type Pose = 'front' | 'angle' | 'walk';
export const poses: Pose[] = ['front', 'angle', 'walk'];
export type ModelBackground = 'lightgray' | 'white';
export const modelBackgrounds: ModelBackground[] = ['lightgray', 'white'];
export const onModelRatios: AspectRatio[] = ['3:4', '4:5', '1:1'];

export interface OnModelSettings {
  garment: GarmentKind;
  framing: Framing;
  pose: Pose;
  background: ModelBackground;
  aspectRatio: AspectRatio;
}

export const onModelDefaults: OnModelSettings = {
  garment: 'auto',
  framing: 'full',
  pose: 'front',
  background: 'lightgray',
  aspectRatio: '3:4',
};

export function parseOnModelSettings(raw: unknown): OnModelSettings | null {
  const s = { ...onModelDefaults, ...((raw as object) || {}) };
  if (
    !garmentKinds.includes(s.garment) ||
    !framings.includes(s.framing) ||
    !poses.includes(s.pose) ||
    !modelBackgrounds.includes(s.background) ||
    !onModelRatios.includes(s.aspectRatio)
  ) {
    return null;
  }
  return {
    garment: s.garment,
    framing: s.framing,
    pose: s.pose,
    background: s.background,
    aspectRatio: s.aspectRatio,
  };
}

const KEEP_BASE =
  'Keep the plain light beige trousers and white sneakers from the second image for the rest of the outfit.';

const garmentWords: Record<GarmentKind, string> = {
  auto: 'First work out what the first image shows: a single top, outerwear, a bottom (trousers, jeans, shorts or a skirt), a dress or one-piece, or a set of several pieces worn together (for example a top with trousers). Dress the model in every garment piece shown in the first image. From the second image keep only what those pieces do not replace: keep the plain light beige trousers if no bottom is shown, keep the plain white t-shirt if no top is shown and wear outerwear open over it, and keep the white sneakers.',
  set: 'The first image shows a set of several pieces worn together, for example a top with trousers or a matching jacket and skirt: dress the model in every piece, replacing the t-shirt and the trousers from the second image. Keep the white sneakers.',
  top: `The garment is a top. ${KEEP_BASE}`,
  outerwear: `The garment is outerwear: wear it open over the plain white t-shirt from the second image. ${KEEP_BASE}`,
  bottom:
    'The garment is a bottom (trousers, jeans, shorts or a skirt): it replaces the beige trousers. Keep the plain white t-shirt and white sneakers from the second image.',
  dress:
    'The garment is a dress or a one-piece: it replaces the t-shirt and the trousers. Keep the white sneakers from the second image.',
};

const framingWords: Record<Framing, string> = {
  full: 'Full body from head to feet in frame, with space around it.',
  knee: 'Framed from the top of the head to just below the knees, so the garment fills more of the image.',
};

const poseWords: Record<Pose, string> = {
  front: 'Standing straight, facing the camera, arms relaxed at the sides.',
  angle:
    'Standing turned about 30 degrees to one side, face toward the camera, arms relaxed, so the side of the garment shows.',
  walk: 'Walking toward the camera in a natural relaxed stride, arms swinging slightly.',
};

const backgroundWords: Record<ModelBackground, string> = {
  lightgray: 'Seamless plain light gray studio background',
  white: 'Seamless plain white studio background',
};

/** The model prompt; image 1 is the garment, image 2 the preset model. */
export function buildOnModelPrompt(model: PresetModel, s: OnModelSettings) {
  const child = model.age === 'kid';
  return [
    'Create a photorealistic e-commerce on-model product photo.',
    'The first image shows clothing, possibly on a mannequin or hanger, laid flat, or worn by a person; use only the clothing, never the person, their face or anything added on top of the photo. The second image shows a fashion model.',
    'Show the same person from the second image, with the same face, hair, skin tone, body shape, height and age, wearing the clothing from the first image.',
    'Keep every garment exactly as it is: the same color, fabric, texture, sheen, print, collar, buttons, pockets, sleeve length, hem length and cut; do not redesign, simplify or add details. The clothing fits the body naturally with realistic drape and folds.',
    garmentWords[s.garment],
    child
      ? `The model is a ${model.years}-year-old child: a modest, age-appropriate children's clothing catalog photo with a neutral, natural pose.`
      : '',
    poseWords[s.pose],
    framingWords[s.framing],
    `${backgroundWords[s.background]}, soft even lighting, sharp focus.`,
    'No text, no logo, no props.',
  ]
    .filter(Boolean)
    .join(' ');
}
