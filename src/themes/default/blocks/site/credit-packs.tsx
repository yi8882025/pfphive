'use client';

import { processingModes } from '@/config/apparel';

import { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Link } from '@/core/i18n/navigation';
import { PaymentModal } from '@/shared/blocks/payment/payment-modal';
import { Button } from '@/shared/components/ui/button';

import { useAppContext } from '@/shared/contexts/app';
import { track, trackEvent } from '@/shared/lib/track';
import { getAvailablePaymentProviders } from '@/shared/lib/payment-choices';
import { cn } from '@/shared/lib/utils';
import { PricingItem } from '@/shared/types/blocks/pricing';

/** Credit packs and monthly plans share the existing authenticated checkout. */
export function CreditPacks({
  items,
  generationNote,
}: {
  items: PricingItem[];
  generationNote?: string;
}) {
  const { user, setIsShowSignModal, setIsShowPaymentModal, configs } =
    useAppContext();
  const locale = useLocale();
  const t = useTranslations('apparel.packs');
  const value = useTranslations('pages.pricing.value');
  const baseline = items.find((item) => item.product_id === 'credits-150');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<PricingItem | null>(null);
  const [imageId, setImageId] = useState<string | null>(null);
  useEffect(
    () => setImageId(new URLSearchParams(window.location.search).get('image')),
    []
  );
  const autoStarted = useRef(false);
  const pending = useRef<PricingItem | null>(null);

  const buy = async (item: PricingItem, provider?: string) => {
    if (
      item.interval === 'month' &&
      configs.waffo_subscription_ready !== 'true'
    ) {
      toast.error(t('monthly_unavailable'));
      return;
    }
    if (!provider) {
      const params = new URLSearchParams(window.location.search);
      void trackEvent('purchase_entry_clicked', {
        path: window.location.pathname,
        entry: params.get('entry') || 'pricing',
        mode: params.get('mode') || 'standard',
        balance: user?.credits?.remainingCredits,
        planId: item.product_id,
      });
      track('checkout_clicked', { product: item.product_id });
    }
    if (!user) {
      pending.current = item;
      setIsShowPaymentModal(false);
      setIsShowSignModal(true);
      return;
    }
    if (
      !provider &&
      item.product_id === 'single-image' &&
      getAvailablePaymentProviders(configs, item).join(',') === 'paypal'
    )
      return buy(item, 'paypal');

    if (
      !provider &&
      (item.interval === 'one-time' ||
        configs.select_payment_enabled === 'true')
    ) {
      setSelectedItem(item);
      setIsShowPaymentModal(true);
      return;
    }
    const selectedProvider =
      provider ||
      (item.interval === 'month'
        ? 'waffo'
        : configs.default_payment_provider || '');
    if (
      !getAvailablePaymentProviders(configs, item).includes(selectedProvider)
    ) {
      toast.error(t('checkout_failed'));
      return;
    }
    setLoadingId(item.product_id);
    try {
      const resp = await fetch('/api/payment/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          return_to: new URLSearchParams(window.location.search).get('from'),
          product_id: item.product_id,
          image_task_id: item.image_task_id,
          currency: item.currency,
          locale,
          payment_provider: selectedProvider,
          metadata: {
            path:
              new URLSearchParams(window.location.search).get('from') ||
              window.location.pathname,
            entry:
              new URLSearchParams(window.location.search).get('entry') ||
              'pricing',
            mode:
              new URLSearchParams(window.location.search).get('mode') ||
              'standard',
          },
        }),
      });
      if (resp.status === 401) {
        setIsShowPaymentModal(false);
        setIsShowSignModal(true);
        setLoadingId(null);
        return;
      }
      const { code, message, data } = await resp.json();
      if (code !== 0 || !data?.checkoutUrl) {
        throw new Error(message || 'checkout failed');
      }
      window.location.href = data.checkoutUrl;
    } catch (e: any) {
      toast.error(t('checkout_failed'));
      setLoadingId(null);
    }
  };

  useEffect(() => {
    if (!user || !Object.keys(configs).length || autoStarted.current) return;
    const params = new URLSearchParams(window.location.search);
    const target = params.get('checkout');
    const requested = items.find(
      (item) =>
        item.product_id ===
        (target === 'single-image' ? 'single-image' : 'credits-20')
    );
    const item =
      pending.current ||
      (target === 'starter'
        ? requested
        : target === 'single-image' && params.get('image') && requested
          ? { ...requested, image_task_id: params.get('image')! }
          : null);
    if (!item || !getAvailablePaymentProviders(configs, item).length) return;
    autoStarted.current = true;
    pending.current = null;
    void buy(item);
  }, [user?.id, configs]);

  const cards = (interval: string) => (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 md:gap-5">
      {items
        .filter(
          (item) =>
            item.interval === interval && item.product_id !== 'single-image'
        )
        .map((item) => {
          const featured = !!item.is_featured;
          const bulk = (item.credits || 0) >= 900;
          const savings =
            bulk && baseline?.credits
              ? Math.round(
                  (1 -
                    item.amount /
                      item.credits! /
                      (baseline.amount / baseline.credits)) *
                    100
                )
              : 0;
          return (
            <div
              key={item.product_id}
              className={cn(
                'reveal lift relative flex min-w-0 flex-col rounded-3xl p-6 md:p-8',
                bulk ? 'lg:col-span-3' : 'lg:col-span-2',
                featured
                  ? 'bg-night text-night-text shadow-lg'
                  : 'border-line bg-card border'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  className={cn(
                    'text-lg font-semibold tracking-tight',
                    featured ? 'text-night-text' : 'text-text'
                  )}
                >
                  {item.title}
                </h2>
                {item.label && (
                  <span
                    className={cn(
                      'eyebrow rounded-full px-2.5 py-1 text-[0.6875rem]',
                      featured
                        ? 'bg-night-text text-night'
                        : 'bg-bg-sub text-text'
                    )}
                  >
                    {item.label}
                  </span>
                )}
              </div>
              <p
                className={cn(
                  'mt-6 md:mt-8 font-[family-name:var(--font-display)] text-6xl leading-none tracking-tight',
                  featured ? 'text-night-text' : 'text-text'
                )}
              >
                {item.price}
                {item.unit && (
                  <span className="ml-1 text-base font-normal tracking-normal">
                    {item.unit}
                  </span>
                )}
              </p>
              <p
                className={cn(
                  'mt-3 text-sm',
                  featured ? 'text-night-sub' : 'text-text-sub'
                )}
              >
                {item.description}
              </p>
              {item.interval === 'one-time' && (item.credits || 0) > 0 && (
                <p
                  data-unit-price={item.product_id}
                  className={cn(
                    'mt-3 text-sm font-semibold',
                    featured ? 'text-night-text' : 'text-text'
                  )}
                >
                  {t('per_generation', {
                    price: new Intl.NumberFormat(locale, {
                      style: 'currency',
                      currency: item.currency || 'USD',
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 3,
                    }).format(
                      item.amount /
                        100 /
                        Math.floor(
                          item.credits! /
                            processingModes.standard.creditsPerImage
                        )
                    ),
                  })}
                </p>
              )}
              {savings > 0 && (
                <p
                  data-pack-savings={item.product_id}
                  className={cn(
                    'mt-3 rounded-xl px-3 py-2 text-sm font-semibold',
                    featured
                      ? 'bg-night-text text-night'
                      : 'bg-bg-sub text-text'
                  )}
                >
                  {value('saving', { percent: savings })}
                </p>
              )}
              {item.interval === 'month' && (
                <p className="mt-3 text-sm font-semibold">
                  {item.credits} {t('credits_per_month')}
                </p>
              )}
              <ul
                className={cn(
                  'mt-6 md:mt-8 flex-1 space-y-3 border-t pt-6 text-sm',
                  featured ? 'border-night-line' : 'border-line'
                )}
              >
                {item.features?.map((feature) => (
                  <li
                    key={feature}
                    className={cn(
                      'flex items-start gap-2.5',
                      featured ? 'text-night-text' : 'text-text'
                    )}
                  >
                    <Check
                      aria-hidden
                      strokeWidth={2}
                      className="text-mint mt-0.5 size-4 shrink-0"
                    />
                    {feature}
                  </li>
                ))}
              </ul>
              {item.interval === 'month' && (
                <p className="mt-6 text-sm">{t('monthly_terms')}</p>
              )}
              <Button
                type="button"
                onClick={() => buy(item)}
                disabled={
                  !!loadingId ||
                  (item.interval === 'month' &&
                    configs.waffo_subscription_ready !== 'true')
                }
                aria-busy={loadingId === item.product_id}
                className={cn(
                  'btn mt-6 md:mt-8 h-auto min-h-12 w-full py-3 leading-snug whitespace-normal',
                  featured ? 'btn-light' : 'btn-ink'
                )}
              >
                {loadingId === item.product_id && (
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                )}
                {item.interval === 'month' &&
                configs.waffo_subscription_ready !== 'true'
                  ? t('monthly_unavailable')
                  : item.button?.title}
              </Button>
            </div>
          );
        })}
    </div>
  );

  const single = items.find((item) => item.product_id === 'single-image');
  return (
    <>
      {single && (
        <div className="border-line bg-card mb-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 md:p-6">
          <div>
            <h2 className="text-text text-xl font-semibold">
              {single.title} · {single.price}
            </h2>
            <p className="text-text-sub mt-2 text-sm">{single.description}</p>
          </div>
          {imageId ? (
            <Button
              className="btn btn-ink min-h-12"
              disabled={!!loadingId}
              onClick={() => buy({ ...single, image_task_id: imageId })}
            >
              {single.button?.title}
            </Button>
          ) : (
            <Link className="btn btn-ink min-h-12" href="/my-images">
              {t('choose_image')}
            </Link>
          )}
        </div>
      )}
      <p className="text-text-sub mb-6 text-center text-sm">{value('same')}</p>
      {cards('one-time')}
      <p className="mt-5 text-center text-sm text-text-sub">
        {generationNote || t('generation_note')}
      </p>
      <PaymentModal
        isLoading={!!loadingId}
        pricingItem={selectedItem}
        onCheckout={buy}
      />
    </>
  );
}
