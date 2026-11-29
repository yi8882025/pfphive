/** Transparent PNG sizes offered on /tag/invisible-pfp (shared by server and client code). */
export const INVISIBLE_SIZES = [
  { key: 'discord', name: 'Discord avatar', w: 512, h: 512, hint: '512 × 512 · recommended', shape: '' },
  { key: 'server', name: 'Server icon', w: 512, h: 512, hint: '512 × 512 · square', shape: 'sq' },
  { key: 'banner', name: 'Blank banner', w: 680, h: 240, hint: '680 × 240 · Nitro', shape: 'wide' },
  { key: 'original', name: 'Original', w: 1024, h: 1024, hint: '1024 × 1024', shape: '' },
] as const;
