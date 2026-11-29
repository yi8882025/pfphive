import Image, { ImageProps } from 'next/image';

import { cn } from '@/shared/lib/utils';

/**
 * An image that fills its positioned, sized parent, like next/image `fill`,
 * but with width and height on the <img> (`fill` leaves them out, and
 * audits count that as an unsized image). The parent still sets the box;
 * width and height only state the aspect ratio, so pass the parent's.
 */
export function FillImage({
  width = 1024,
  height = 1024,
  className,
  ...props
}: Omit<ImageProps, 'fill'>) {
  return (
    <Image
      {...props}
      width={width}
      height={height}
      className={cn('absolute inset-0 size-full', className)}
    />
  );
}
