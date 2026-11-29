'use client';

import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import { track } from '@/shared/lib/track';

/** Return to the mounted tool so uploads and settings are retained. */
export function TryYourPhoto({
  label,
  href,
  targetId = 'garment-upload',
}: {
  label: string;
  href?: string;
  targetId?: string;
}) {
  const className = 'btn btn-ink min-h-12 max-w-full whitespace-nowrap px-5';
  if (href)
    return (
      <Button asChild className={className}>
        <Link href={href}>
          {label}
          <ArrowUpRight aria-hidden className="size-4 shrink-0" />
        </Link>
      </Button>
    );
  return (
    <Button
      type="button"
      className={className}
      data-try-your-photo
      onClick={() => {
        const target = document.getElementById(targetId);
        if (!target) return;
        target.scrollIntoView({
          block: 'start',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 'instant'
            : 'smooth',
        });
        target.focus({ preventScroll: true });
        track('example_try_clicked', { path: window.location.pathname });
      }}
    >
      {label}
      <ArrowUpRight aria-hidden className="size-4 shrink-0" />
    </Button>
  );
}
