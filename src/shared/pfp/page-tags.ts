/**
 * Which published images each gallery page shows: images carrying ALL listed
 * tag slugs (vocabulary in src/shared/models/pfp.ts TAG_VOCAB), of `type`.
 */
export const PAGE_MATCH: Record<string, { tags: string[]; type?: 'pfp' | 'banner' | 'icon' }> = {
  banners: { tags: [], type: 'banner' },
  anime: { tags: ['anime'], type: 'pfp' },
  aesthetic: { tags: ['aesthetic'], type: 'pfp' },
  cute: { tags: ['cute'], type: 'pfp' },
  dark: { tags: ['dark'], type: 'pfp' },
  cat: { tags: ['cat'], type: 'pfp' },
  matching: { tags: ['couple'], type: 'pfp' },
  boy: { tags: ['boy'], type: 'pfp' },
  girl: { tags: ['girl'], type: 'pfp' },
  cool: { tags: ['cool'], type: 'pfp' },
  sad: { tags: ['sad'], type: 'pfp' },
  'dark-anime-pfp': { tags: ['anime', 'dark'], type: 'pfp' },
  'purple-anime-pfp': { tags: ['anime', 'purple'], type: 'pfp' },
  'moody-anime-pfp': { tags: ['anime', 'moody'], type: 'pfp' },
  'black-anime-pfp': { tags: ['anime', 'black'], type: 'pfp' },
  'pink-anime-pfp': { tags: ['anime', 'pink'], type: 'pfp' },
  'anime-dp': { tags: ['anime', 'instagram'], type: 'pfp' },
  'aesthetic-anime-pfp': { tags: ['anime', 'aesthetic'], type: 'pfp' },
  'cute-cat-pfp': { tags: ['cute', 'cat'], type: 'pfp' },
  'matching-anime-pfp': { tags: ['anime', 'couple'], type: 'pfp' },
  // locale-only pages (src/shared/pfp/locales)
  moody: { tags: ['moody'], type: 'pfp' },
  wechat: { tags: [], type: 'pfp' },
  ig: { tags: ['instagram'], type: 'pfp' },
  line: { tags: [], type: 'pfp' },
  x: { tags: [], type: 'pfp' },
  kakao: { tags: [], type: 'pfp' },
  whatsapp: { tags: [], type: 'pfp' },
  discord: { tags: ['discord-pfp'], type: 'pfp' },
};
