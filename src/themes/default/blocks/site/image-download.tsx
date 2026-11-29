'use client';

import { PublicEmail } from '@/shared/blocks/common/public-email';

import { useEffect, useRef } from 'react';
import { Download, LockKeyhole } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAppContext } from '@/shared/contexts/app';
import { track, trackEvent } from '@/shared/lib/track';
import { StarterPurchase } from './starter-purchase';

export function TrialDownloadNotice({
  canDownload,
}: {
  canDownload?: boolean;
}) {
  const { user } = useAppContext();
  const t = useTranslations('apparel.tool');
  if (canDownload ?? user?.credits?.canDownload === true) return null;
  return (
    <p className="text-text-sub w-full text-sm">{t('trial_preview_notice')}</p>
  );
}

/** UI mirrors the server's account-level entitlement; unknown state stays locked. */
export function ImageDownload({
  id,
  canDownload,
  compact = false,
  tool,
}: {
  id: string;
  canDownload?: boolean;
  compact?: boolean;
  tool?: string;
}) {
  const { user } = useAppContext();
  const t = useTranslations('apparel.tool');
  const unlocked = canDownload ?? user?.credits?.canDownload === true;
  const arm = user?.catalogSupportArm;
  const purchaseEntry = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const entry = purchaseEntry.current;
    if (!arm || !entry || compact || unlocked) return;
    const observer = new IntersectionObserver(([item]) => {
      if (!item.isIntersecting) return;
      observer.disconnect();
      void trackEvent('catalog_support_exposure', { variant: arm });
    });
    observer.observe(entry);
    return () => observer.disconnect();
  }, [arm, compact, unlocked, user?.id]);
  const className = compact
    ? 'press border-line text-text inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border p-2 focus-visible:outline-2 focus-visible:outline-offset-2'
    : 'btn btn-ink min-h-12';
  if (!unlocked)
    return (
      <div
        ref={purchaseEntry}
        className="flex max-w-full flex-wrap gap-3"
        data-trial-purchase
      >
        {!compact && (
          <p className="w-full max-w-[58ch] text-sm text-text-sub">
            {t('unlock_details')}
          </p>
        )}
        <StarterPurchase
          entry="trial_download"
          product="single-image"
          imageId={id}
          className={className}
        >
          <LockKeyhole aria-hidden className="size-4 shrink-0" />
          <span className={compact ? 'sr-only' : undefined}>
            {t('unlock_download')}
          </span>
        </StarterPurchase>
        {!compact && (
          <StarterPurchase
            entry="trial_download"
            className="btn btn-quiet min-h-12"
          >
            {t('download_pack')}
          </StarterPurchase>
        )}
        {!compact && arm === 'support' && (
          <PublicEmail className="link-u w-fit text-sm" subject="catalog">
            {t('catalog_support')}
          </PublicEmail>
        )}
      </div>
    );
  return (
    <a
      href={`/api/apparel/download?id=${encodeURIComponent(id)}`}
      className={className}
      aria-label={compact ? t('download') : undefined}
      onClick={() => track('download_clicked', { tool: tool || 'apparel' })}
    >
      <Download aria-hidden className="size-4 shrink-0" />
      {!compact && t('download')}
    </a>
  );
}
