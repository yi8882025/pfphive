'use client';

import { useEffect, useRef, useState } from 'react';
import { Expand, Hand, Minus, Plus, ScanLine, Shrink, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { cn } from '@/shared/lib/utils';

export function StudioCanvas({
  original,
  result,
  busy,
  initialCompare = true,
  onClose,
}: {
  original: string;
  result?: { url: string; id: string; background?: string } | null;
  busy: boolean;
  initialCompare?: boolean;
  // set when the canvas is itself shown in a dialog (result viewer): the
  // viewport fills the screen and the full-screen button closes it
  onClose?: () => void;
}) {
  const t = useTranslations('apparel.tool');
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [moving, setMoving] = useState(false);
  const [compare, setCompare] = useState(initialCompare);
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{
    x: number;
    y: number;
    startX: number;
    startY: number;
  } | null>(null);
  useEffect(() => {
    setZoom(100);
    setPan({ x: 0, y: 0 });
    setMoving(false);
  }, [original, result?.id, expanded]);
  const fit = () => {
    setZoom(100);
    setPan({ x: 0, y: 0 });
    setMoving(false);
  };
  const adjustZoom = (next: number) => {
    setZoom(next);
    setPan({ x: 0, y: 0 });
    setMoving(next > 100);
  };
  const zoomStyle = {
    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})`,
    transformOrigin: 'center',
  };
  // compared images sit side by side (half the width) from the sm
  // breakpoint, stacked (full width) on phones
  const panelWidth = (width: number) =>
    result && compare && width >= 600 ? width / 2 : width;
  const view = (fullscreen: boolean) => (
    <>
      <div className="studio-toolbar mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          <Button
            variant="outline"
            size="sm"
            disabled={!result || busy}
            aria-pressed={compare}
            onClick={() => {
              setCompare(!compare);
              setMoving(false);
            }}
          >
            <ScanLine />
            {t('compare')}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={zoom === 100}
            aria-label={t('pan')}
            title={t('pan')}
            aria-pressed={moving}
            onClick={() => setMoving(!moving)}
          >
            <Hand />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('zoom_out')}
            disabled={zoom <= 100}
            onClick={() => adjustZoom(Math.max(100, zoom - 25))}
          >
            <Minus />
          </Button>
          <span className="min-w-10 text-center font-mono text-xs">
            {zoom}%
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('zoom_in')}
            disabled={zoom >= 300}
            onClick={() => adjustZoom(Math.min(300, zoom + 25))}
          >
            <Plus />
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={t('zoom_reset')}
            onClick={fit}
          >
            {t('fit')}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={
              onClose
                ? t('close')
                : fullscreen
                  ? t('exit_fullscreen')
                  : t('fullscreen')
            }
            onClick={() => (onClose ? onClose() : setExpanded(!fullscreen))}
          >
            {onClose ? <X /> : fullscreen ? <Shrink /> : <Expand />}
          </Button>
        </div>
      </div>
      <div
        className={cn(
          'studio-viewport relative overflow-hidden rounded-xl bg-[#faf8f4]',
          moving && 'cursor-grab active:cursor-grabbing'
        )}
        tabIndex={moving ? 0 : undefined}
        role={moving ? 'region' : undefined}
        aria-label={moving ? t('pan_hint') : undefined}
        style={{
          height: fullscreen ? 'calc(100dvh - 180px)' : undefined,
          touchAction: moving ? 'none' : 'pan-y',
        }}
        onKeyDown={(e) => {
          if (
            !moving ||
            !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
          )
            return;
          e.preventDefault();
          const box = e.currentTarget.getBoundingClientRect();
          const limitX = (panelWidth(box.width) * (zoom / 100 - 1)) / 2;
          const limitY = (box.height * (zoom / 100 - 1)) / 2;
          setPan((p) => ({
            x: Math.max(
              -limitX,
              Math.min(
                limitX,
                p.x +
                  (e.key === 'ArrowLeft'
                    ? 30
                    : e.key === 'ArrowRight'
                      ? -30
                      : 0)
              )
            ),
            y: Math.max(
              -limitY,
              Math.min(
                limitY,
                p.y +
                  (e.key === 'ArrowUp' ? 30 : e.key === 'ArrowDown' ? -30 : 0)
              )
            ),
          }));
        }}
        onPointerDown={(e) => {
          if (!moving || e.button !== 0) return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            startX: pan.x,
            startY: pan.y,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const box = e.currentTarget.getBoundingClientRect();
          const limitX = (panelWidth(box.width) * (zoom / 100 - 1)) / 2;
          const limitY = (box.height * (zoom / 100 - 1)) / 2;
          setPan({
            x: Math.max(
              -limitX,
              Math.min(limitX, drag.current.startX + e.clientX - drag.current.x)
            ),
            y: Math.max(
              -limitY,
              Math.min(limitY, drag.current.startY + e.clientY - drag.current.y)
            ),
          });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {result && compare ? (
          // original left (top on phones), result right, zoomed and moved
          // together so the same detail sits in the same place in both
          <div className="studio-compare grid h-full w-full grid-rows-2 gap-1.5 sm:grid-cols-2 sm:grid-rows-1">
            {[
              { src: original, alt: t('original_alt'), label: t('before') },
              { src: result.url, alt: t('result_alt'), label: t('after') },
            ].map((img, i) => (
              <div
                key={img.src}
                className="studio-artboard relative h-full min-h-0 overflow-hidden rounded-lg"
              >
                <div className="h-full w-full" style={zoomStyle}>
                  <img
                    src={img.src}
                    alt={img.alt}
                    draggable={false}
                    className="h-full w-full object-contain"
                  />
                </div>
                <span
                  className={cn(
                    'eyebrow pointer-events-none absolute top-2 left-2 rounded-full px-2.5 py-1 text-[0.6875rem]',
                    i === 0 ? 'bg-card/95 text-text' : 'bg-text text-card'
                  )}
                >
                  {img.label}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="h-full w-full" style={zoomStyle}>
            <img
              src={result?.url || original}
              alt={result ? t('result_alt') : t('photo_alt')}
              draggable={false}
              className={cn(
                'h-full w-full object-contain',
                busy && 'opacity-60'
              )}
            />
          </div>
        )}
        {busy && (
          <span
            aria-hidden
            className="shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-[linear-gradient(90deg,transparent,rgba(189,121,90,0.25),transparent)]"
          />
        )}
      </div>
      <p className="mt-2 text-xs text-text-sub">
        {zoom > 100 ? t('pan_hint') : t('fit_hint')}
      </p>
    </>
  );
  if (onClose) return view(true);
  return (
    <>
      {view(false)}
      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent
          showCloseButton={false}
          className="studio w-[calc(100%-2rem)] max-w-none sm:max-w-none"
        >
          <DialogTitle className="sr-only">{t('fullscreen')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('fit_hint')}
          </DialogDescription>
          {view(true)}
        </DialogContent>
      </Dialog>
    </>
  );
}
