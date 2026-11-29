import Image from 'next/image';

import type { PfpImage } from './data';
import { r2Srcset } from './r2-image';

/** Absolutely positioned, cover-cropped image filling its (relative) parent. */
export function Pic({
  img,
  sizes,
  priority = false,
  decorative = false,
  className = '',
}: {
  img: PfpImage;
  sizes: string;
  priority?: boolean;
  decorative?: boolean;
  className?: string;
}) {
  const r2 = r2Srcset(img);
  return (
    <span className={`ph-img ${className}`} aria-hidden={decorative || undefined}>
      {r2 ? (
        // R2 width variants straight from Cloudflare's edge (see r2-image.ts)
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={r2.src}
          srcSet={r2.srcSet}
          sizes={sizes}
          alt={decorative ? '' : img.alt}
          width={img.width}
          height={img.height}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', color: 'transparent', ...img.preview }}
        />
      ) : (
        <Image
          src={img.src}
          alt={decorative ? '' : img.alt}
          fill
          sizes={sizes}
          priority={priority}
          quality={75}
          style={img.preview}
        />
      )}
    </span>
  );
}
