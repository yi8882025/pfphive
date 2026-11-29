'use client';
import { ReactNode, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useAppContext } from '@/shared/contexts/app';
import { trackEvent } from '@/shared/lib/track';
import { starterCheckoutHref } from '@/shared/lib/starter-checkout';

export function StarterPurchase({
  entry,
  mode = 'standard',
  beforeNavigate,
  className = '',
  children,
  product = 'starter',
  imageId,
}: {
  entry:
    | 'generation_success'
    | 'insufficient_credits'
    | 'restricted_standard'
    | 'trial_download';
  mode?: string;
  beforeNavigate?: () => Promise<unknown>;
  className?: string;
  children?: ReactNode;
  product?: 'starter' | 'single-image';
  imageId?: string;
}) {
  const t = useTranslations('common.purchase');
  const locale = useLocale();
  const path = usePathname();
  const { user } = useAppContext();
  const ref = useRef<HTMLAnchorElement>(null);
  const viewed = useRef(false);
  const detail = {
    path,
    entry,
    mode,
    balance: user?.credits?.remainingCredits,
    planId: product === 'single-image' ? 'single-image' : 'credits-20',
  };
  useEffect(() => {
    if (!ref.current || !user) return;
    const observer = new IntersectionObserver(
      ([record]) => {
        if (!record.isIntersecting || viewed.current) return;
        viewed.current = true;
        void trackEvent('purchase_entry_viewed', detail);
        if (entry === 'insufficient_credits')
          void trackEvent('insufficient_credits_viewed', detail);
      },
      { threshold: 0.5 }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [user?.id, path, entry, mode, product, imageId]);
  const href = starterCheckoutHref(locale, path, entry, mode, product, imageId);
  return (
    <a
      ref={ref}
      href={href}
      className={className || 'btn btn-ink min-h-12 w-full'}
      onClick={async (event) => {
        event.preventDefault();
        void trackEvent('purchase_entry_clicked', detail);
        if (entry === 'restricted_standard')
          void trackEvent('restricted_standard_clicked', detail);
        if (beforeNavigate) await beforeNavigate().catch(() => {});
        window.location.assign(href);
      }}
    >
      {children ?? t('starter')}
    </a>
  );
}
