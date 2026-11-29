'use client';

import { useState } from 'react';
import { Expand, ScanLine } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { cn } from '@/shared/lib/utils';

import { StudioCanvas } from './studio-canvas';

/**
 * "View large" and "Compare with original" for a finished image: both open
 * the studio canvas full screen, with the before/after slider off or on.
 */
export function ResultViewer({
  original,
  result,
  className,
  compact = false,
}: {
  // the photo the result was made from; without it only View large shows
  original?: string;
  result: { id: string; url: string };
  className?: string;
  // icon-only buttons for small cards
  compact?: boolean;
}) {
  const t = useTranslations('apparel.tool');
  const [open, setOpen] = useState<'large' | 'compare' | null>(null);
  const button = (mode: 'large' | 'compare') => {
    const label = t(mode === 'large' ? 'view_large' : 'compare_original');
    const Icon = mode === 'large' ? Expand : ScanLine;
    return (
      <Button
        type="button"
        variant="outline"
        size={compact ? 'icon-sm' : 'sm'}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
        onClick={() => setOpen(mode)}
        className={compact ? 'size-9' : undefined}
      >
        <Icon />
        {!compact && label}
      </Button>
    );
  };
  return (
    <>
      <div className={cn('flex flex-wrap gap-1.5', className)}>
        {button('large')}
        {original && button('compare')}
      </div>
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent
          showCloseButton={false}
          className="studio w-[calc(100%-2rem)] max-w-none sm:max-w-none"
        >
          <DialogTitle className="sr-only">
            {t(open === 'compare' ? 'compare_original' : 'view_large')}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t('fit_hint')}
          </DialogDescription>
          {open && (
            <StudioCanvas
              key={open}
              original={original || result.url}
              result={result}
              busy={false}
              initialCompare={open === 'compare' && !!original}
              onClose={() => setOpen(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
