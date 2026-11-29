'use client';

import { ChevronsLeftRight } from 'lucide-react';
import { CSSProperties, PointerEvent, useRef, useState } from 'react';

import { cn } from '@/shared/lib/utils';
import { FillImage } from './fill-image';

/**
 * One before/after case in a single frame: drag (or use the arrow keys on
 * the range input) to move the divider. The result sits on top and is
 * clipped from the left, so the original shows on the left side.
 */
export function CompareSlider({
  before,
  after,
  beforeAlt,
  afterAlt,
  beforeLabel,
  afterLabel,
  dragLabel,
  width = 1024,
  height = 1024,
  sizes,
  start = 50,
  className,
}: {
  before: string;
  after: string;
  beforeAlt: string;
  afterAlt: string;
  beforeLabel: string;
  afterLabel: string;
  dragLabel: string;
  width?: number;
  height?: number;
  sizes: string;
  start?: number;
  className?: string;
}) {
  const [pos, setPos] = useState(start);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const moveTo = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.min(100, Math.max(0, x)));
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    moveTo(e.clientX);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) moveTo(e.clientX);
  };
  const up = () => {
    dragging.current = false;
  };

  return (
    <div
      ref={box}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={
        {
          '--pos': `${pos}%`,
          aspectRatio: `${width}/${height}`,
        } as CSSProperties
      }
      // pan-y keeps vertical page scrolling on touch screens
      className={cn(
        'group/cmp bg-card relative cursor-ew-resize touch-pan-y overflow-hidden select-none',
        className
      )}
    >
      <FillImage
        src={before}
        alt={beforeAlt}
        width={width}
        height={height}
        sizes={sizes}
        draggable={false}
        className="object-cover"
      />
      <div
        className="bg-card absolute inset-0"
        style={{ clipPath: 'inset(0 0 0 var(--pos))' }}
      >
        <FillImage
          src={after}
          alt={afterAlt}
          width={width}
          height={height}
          sizes={sizes}
          draggable={false}
          className="object-contain"
        />
      </div>
      <span className="bg-card/90 text-text absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold">
        {beforeLabel}
      </span>
      <span className="bg-night text-night-text absolute top-3 right-3 rounded-full px-2.5 py-1 text-xs font-semibold">
        {afterLabel}
      </span>
      <span
        aria-hidden
        className="bg-card pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2"
        style={{ left: 'var(--pos)' }}
      />
      <span
        aria-hidden
        className="bg-card text-text shadow-lg pointer-events-none absolute top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full group-has-[input:focus-visible]/cmp:ring-2 group-has-[input:focus-visible]/cmp:ring-brand"
        style={{ left: 'var(--pos)' }}
      >
        <ChevronsLeftRight size={18} strokeWidth={1.75} />
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(pos)}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label={dragLabel}
        className="sr-only"
      />
    </div>
  );
}
