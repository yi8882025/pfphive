import Image from 'next/image';

import type { PfpImage } from './data';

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
  return (
    <span className={`ph-img ${className}`} aria-hidden={decorative || undefined}>
      <Image
        src={img.src}
        alt={decorative ? '' : img.alt}
        fill
        sizes={sizes}
        priority={priority}
        quality={75}
        style={img.preview}
      />
    </span>
  );
}
