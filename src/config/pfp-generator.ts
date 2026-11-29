/**
 * PFP generator options. Clients send only option ids plus a short description;
 * the server builds the provider prompt, so presets can't be bypassed.
 */
export const PFP_GEN_SCENE = 'pfp-generator';
export const PFP_GEN_MODEL = 'gpt-image-2.5-ext';
/** Measured APIMart cost per 1K image (2026-11-24 batch). Used for the daily budget cap. */
export const PFP_GEN_COST_USD = 0.0085;

export const GEN_STYLES = [
  { id: 'anime', name: 'Anime', prompt: 'High quality modern anime illustration, clean cel shading, crisp line art.' },
  { id: 'chibi', name: 'Chibi', prompt: 'Chibi illustration, cute compact proportions, big expressive eyes, simple soft shading.' },
  { id: 'manga', name: 'Manga ink', prompt: 'Black and white Japanese manga ink drawing, screentone shading, expressive lines.' },
  { id: 'cyberpunk', name: 'Cyberpunk', prompt: 'Cyberpunk anime illustration, neon lighting, futuristic city details.' },
  { id: 'pastel', name: 'Soft pastel', prompt: 'Soft pastel anime illustration, gentle light, dreamy colors.' },
  { id: 'retro', name: '90s retro', prompt: 'Retro 1990s anime cel style, city pop colors, subtle film grain.' },
  { id: 'gothic', name: 'Gothic', prompt: 'Gothic dark anime illustration, dramatic shadows, elegant dark details.' },
  { id: 'pixel', name: 'Pixel art', prompt: 'Detailed pixel art portrait, limited palette, crisp pixels, no anti-aliasing blur.' },
] as const;

export const GEN_SUBJECTS = [
  { id: 'girl', name: 'Girl', prompt: 'an anime girl' },
  { id: 'boy', name: 'Boy', prompt: 'an anime boy' },
  { id: 'cat', name: 'Cat', prompt: 'a cat' },
  { id: 'fox', name: 'Fox', prompt: 'a fox spirit' },
  { id: 'demon', name: 'Demon', prompt: 'an anime demon character with small horns' },
  { id: 'angel', name: 'Angel', prompt: 'an anime angel character with a halo' },
  { id: 'robot', name: 'Mecha', prompt: 'a small mecha robot' },
  { id: 'custom', name: 'Only my description', prompt: '' },
] as const;

export const GEN_MOODS = [
  { id: 'cute', name: 'Cute', prompt: 'cute cheerful mood' },
  { id: 'dark', name: 'Dark', prompt: 'dark mysterious mood, low key lighting' },
  { id: 'cool', name: 'Cool', prompt: 'cool confident mood' },
  { id: 'sad', name: 'Sad', prompt: 'quiet sad melancholic mood' },
  { id: 'dreamy', name: 'Dreamy', prompt: 'dreamy soft aesthetic mood' },
  { id: 'funny', name: 'Funny', prompt: 'funny playful expression' },
] as const;

export const GEN_COLORS = [
  { id: 'purple', name: 'Purple', hex: '#b16cff' },
  { id: 'pink', name: 'Pink', hex: '#ff6fb5' },
  { id: 'black', name: 'Black', hex: '#1a1a1a' },
  { id: 'blue', name: 'Blue', hex: '#3d8bff' },
  { id: 'red', name: 'Red', hex: '#ff3b4f' },
  { id: 'green', name: 'Green', hex: '#34d17a' },
  { id: 'orange', name: 'Orange', hex: '#ff9a3c' },
  { id: 'white', name: 'White', hex: '#f2f2f2' },
] as const;

export const GEN_FORMATS = [
  { id: 'pfp', name: 'PFP 1:1', size: '1:1' },
  { id: 'banner', name: 'Banner 16:9', size: '16:9' },
] as const;

const SUFFIX = {
  pfp: 'Original character, not based on any existing anime, game or franchise, not a real person. Square profile picture composition: head and shoulders centered, face in the middle third, clear silhouette that stays readable as a small circle avatar. No text, no letters, no watermark, no logo, no border.',
  banner:
    'Original artwork, not based on any existing anime, game or franchise, not a real person. Wide horizontal banner composition, main subject in the right third, calm open space on the left, important details away from the top and bottom edges. No text, no letters, no watermark, no logo, no border.',
};

/** Words that are rejected before any provider call (the provider also moderates). */
const BLOCKED = /\b(nude|naked|nsfw|sex|sexy|lingerie|underwear|bikini|porn|hentai|gore|blood|loli|shota|child|kid|minor|teen)\b/i;

export type GenSettings = { style: string; subject: string; mood: string; color: string; format: 'pfp' | 'banner'; description: string };

const pick = <T extends { id: string }>(list: readonly T[], id: unknown) => list.find((x) => x.id === id);

export function parseGenSettings(v: any): GenSettings {
  const style = pick(GEN_STYLES, v?.style);
  const subject = pick(GEN_SUBJECTS, v?.subject);
  const mood = pick(GEN_MOODS, v?.mood);
  const color = pick(GEN_COLORS, v?.color);
  const format = pick(GEN_FORMATS, v?.format ?? 'pfp');
  const description = typeof v?.description === 'string' ? v.description.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
  if (!style || !subject || !mood || !color || !format) throw new Error('invalid_settings');
  if (subject.id === 'custom' && description.length < 8) throw new Error('description_required');
  if (BLOCKED.test(description)) throw new Error('prompt_blocked');
  return { style: style.id, subject: subject.id, mood: mood.id, color: color.id, format: format.id, description };
}

export function genPrompt(s: GenSettings) {
  const style = pick(GEN_STYLES, s.style)!;
  const subject = pick(GEN_SUBJECTS, s.subject)!;
  const mood = pick(GEN_MOODS, s.mood)!;
  const color = pick(GEN_COLORS, s.color)!;
  const what = [subject.prompt, s.description].filter(Boolean).join(', ');
  return `${what}. ${mood.prompt}, ${color.name.toLowerCase()} as the main color. ${style.prompt} ${SUFFIX[s.format]}`;
}

export const genSize = (s: GenSettings) => pick(GEN_FORMATS, s.format)!.size;
export const validGenId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);
