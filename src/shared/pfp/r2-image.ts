/**
 * Gallery files in R2 come with pre-made width variants (scripts/pfp-thumbs.mjs):
 *   <base>/pfp/<name>         original
 *   <base>/pfp/w<N>/<name>    resized to N px wide
 * They are served straight from Cloudflare's edge, so the gallery never goes
 * through the Next image optimizer (which Cloudflare does not cache).
 * Keep VARIANTS in sync with scripts/pfp-thumbs.mjs.
 */
export const VARIANTS = { pfp: [256, 512, 768], banner: [480, 960] } as const;

const BASE = (process.env.NEXT_PUBLIC_PFP_IMAGE_BASE || '').replace(/\/$/, '');

export function r2Srcset(img: { src: string; width: number; type?: string }) {
  if (!BASE || !img.src.startsWith(BASE + '/pfp/')) return null;
  const name = img.src.slice(BASE.length + '/pfp/'.length);
  if (name.includes('/')) return null;
  const widths = (img.type === 'banner' ? VARIANTS.banner : VARIANTS.pfp).filter((w) => w < img.width);
  const parts = widths.map((w) => `${BASE}/pfp/w${w}/${name} ${w}w`);
  parts.push(`${img.src} ${img.width}w`);
  const src = widths.length ? `${BASE}/pfp/w${widths[widths.length - 1]}/${name}` : img.src;
  return { src, srcSet: parts.join(', ') };
}
