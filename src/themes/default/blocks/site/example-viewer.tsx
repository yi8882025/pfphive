'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ApparelExample } from '@/config/apparel-examples';
import { useExampleText } from './example-pair';
import { FillImage } from './fill-image';

export function ExampleViewer({
  examples,
  index,
  onIndex,
  onClose,
  initialZoom = false,
  initialOrigin = '50% 50%',
}: {
  examples: ApparelExample[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
  initialZoom?: boolean;
  initialOrigin?: string;
}) {
  const t = useTranslations('pages.examples.interaction');
  const [zoom, setZoom] = useState(initialZoom);
  const [original, setOriginal] = useState(false);
  const [origin, setOrigin] = useState(initialOrigin);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const example = examples[index];
  const text = useExampleText(example);
  const move = (delta: number) => {
    setZoom(false);
    setOriginal(false);
    onIndex((index + delta + examples.length) % examples.length);
  };
  const button = 'btn btn-quiet min-h-11 min-w-11 px-3';
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="bg-night/95 fixed inset-0 z-50" />
        <Dialog.Content
          aria-describedby="example-viewer-description"
          className="bg-bg fixed inset-0 z-50 flex min-w-0 flex-col p-3 md:p-6"
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              move(event.key === 'ArrowRight' ? 1 : -1);
            }
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Dialog.Title className="display-sm mr-auto">
              {example.id}
            </Dialog.Title>
            <button
              type="button"
              className={button}
              onClick={() => setOriginal(!original)}
              aria-pressed={original}
            >
              {original ? t('result') : t('original')}
            </button>
            <button
              type="button"
              className={button}
              aria-label={zoom ? t('zoom_out') : t('zoom_in')}
              aria-pressed={zoom}
              onClick={() => setZoom(!zoom)}
            >
              {zoom ? (
                <Minus aria-hidden size={18} />
              ) : (
                <Plus aria-hidden size={18} />
              )}
            </button>
            <Dialog.Close className={button} aria-label={t('close')}>
              <X aria-hidden size={18} />
            </Dialog.Close>
          </div>
          <div
            className="relative mt-3 min-h-0 flex-1 overflow-hidden rounded-xl border border-line bg-card"
            onTouchStart={(event) => {
              touch.current = {
                x: event.touches[0].clientX,
                y: event.touches[0].clientY,
              };
            }}
            onTouchEnd={(event) => {
              const start = touch.current;
              touch.current = null;
              if (!start || zoom) return;
              const dx = event.changedTouches[0].clientX - start.x;
              const dy = event.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy))
                move(dx < 0 ? 1 : -1);
            }}
          >
            <button
              type="button"
              aria-label={zoom ? t('zoom_out') : t('zoom_in')}
              aria-pressed={zoom}
              className="absolute inset-0 overflow-hidden focus-visible:ring-2 focus-visible:ring-brand"
              style={{ touchAction: zoom ? 'none' : 'pan-y' }}
              onPointerDown={(event) => {
                if (zoom)
                  event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onDoubleClick={() => setZoom((value) => !value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  event.stopPropagation();
                  setZoom((value) => !value);
                }
              }}
              onPointerMove={(event) => {
                if (!zoom) return;
                const bounds = event.currentTarget.getBoundingClientRect();
                setOrigin(
                  `${((event.clientX - bounds.left) / bounds.width) * 100}% ${((event.clientY - bounds.top) / bounds.height) * 100}%`
                );
              }}
            >
              <FillImage
                src={(original ? example.before : example.after)!}
                alt={original ? text.beforeAlt : text.afterAlt}
                sizes="100vw"
                className="object-contain transition-transform duration-300 ease-(--ease) motion-reduce:transition-none"
                style={{
                  transform: `scale(${zoom ? 2.5 : 1})`,
                  transformOrigin: origin,
                }}
              />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              className={button}
              aria-label={t('previous')}
              onClick={() => move(-1)}
            >
              <ChevronLeft aria-hidden size={20} />
            </button>
            <p
              id="example-viewer-description"
              tabIndex={0}
              className="text-text-sub max-h-[35dvh] min-w-0 overflow-y-auto text-center text-sm focus-visible:outline-2 focus-visible:outline-brand"
              aria-live="polite"
            >
              {text.disclosure && (
                <span className="mb-1 block">{text.disclosure}</span>
              )}
              {text.mode && `${text.mode} · `}
              {text.point}
              {text.note && <span className="block">{text.note}</span>}
              {text.attempt && <span className="block">{text.attempt}</span>}
              <span className="block">{t('zoom_hint')}</span>
            </p>
            <button
              type="button"
              className={button}
              aria-label={t('next')}
              onClick={() => move(1)}
            >
              <ChevronRight aria-hidden size={20} />
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
