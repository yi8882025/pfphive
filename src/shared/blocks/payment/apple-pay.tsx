'use client';

import { useEffect, useRef, useState } from 'react';
import type { StripeCheckoutExpressCheckoutElement } from '@stripe/stripe-js';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { useAppContext } from '@/shared/contexts/app';
import { canCheckApplePay } from '@/shared/lib/apple-pay';
import { trackEvent } from '@/shared/lib/track';
import { cn } from '@/shared/lib/utils';
import type { PricingItem } from '@/shared/types/blocks/pricing';

type WalletSession = { clientSecret: string; expiresAt: number };
// Reopening the same pack reuses the pending session, rather than creating another order.
const sessions = new Map<string, Promise<WalletSession>>();
function getSession(
  key: string,
  productId: string,
  currency: string,
  locale: string
): Promise<WalletSession> {
  const existing = sessions.get(key);
  if (existing)
    return existing.then((session) => {
      if (session.expiresAt > Date.now() + 60_000) return session;
      if (sessions.get(key) === existing) sessions.delete(key);
      return getSession(key, productId, currency, locale);
    });
  const pending = fetch('/api/payment/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      return_to: new URLSearchParams(window.location.search).get('from'),
      product_id: productId,
      currency,
      locale,
      payment_provider: 'stripe',
      payment_ui: 'apple_pay',
      metadata: {
        path: window.location.pathname,
        entry: 'apple_pay',
        mode: 'standard',
      },
    }),
  })
    .then(async (response) => {
      const { code, data } = await response.json();
      if (!response.ok || code !== 0 || !data?.clientSecret)
        throw new Error('wallet_checkout_unavailable');
      return {
        clientSecret: data.clientSecret,
        expiresAt: Math.min(
          data.expiresAt * 1000 || Infinity,
          Date.now() + 30 * 60_000
        ),
      };
    })
    .catch((error) => {
      if (sessions.get(key) === pending) sessions.delete(key);
      throw error;
    });
  sessions.set(key, pending);
  return pending;
}

export function ApplePay({
  item,
  disabled,
  onBusyChange,
}: {
  item: PricingItem;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const { user, configs, isShowPaymentModal } = useAppContext();
  const locale = useLocale();
  const t = useTranslations('apparel.packs');
  const mount = useRef<HTMLDivElement>(null);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const [available, setAvailable] = useState(false);
  const userId = user?.id;
  const productId = item.product_id;
  const currency = item.currency || 'usd';
  const key = configs.stripe_publishable_key;

  useEffect(() => {
    setAvailable(false);
    if (
      !isShowPaymentModal ||
      !userId ||
      !productId ||
      !key ||
      !canCheckApplePay(
        window as Window & {
          ApplePaySession?: { canMakePayments: () => boolean };
        }
      )
    )
      return;
    let disposed = false;
    let element: StripeCheckoutExpressCheckoutElement | undefined;
    const init = async () => {
      const { loadStripe } = await import('@stripe/stripe-js/pure');
      const stripe = await loadStripe(key);
      if (!stripe || disposed) return;
      const session = await getSession(
        `${userId}:${key}:${productId}:${currency}`,
        productId,
        currency,
        locale
      );
      if (disposed || !mount.current) return;
      const checkout = stripe.initCheckoutElementsSdk({
        clientSecret: session.clientSecret,
      });
      element = checkout.createExpressCheckoutElement({
        buttonHeight: 48,
        buttonTheme: { applePay: 'black' },
        buttonType: { applePay: 'buy' },
        layout: { maxColumns: 1, maxRows: 1, overflow: 'never' },
        paymentMethodOrder: ['apple_pay'],
        paymentMethods: {
          applePay: 'auto',
          googlePay: 'never',
          link: 'never',
          paypal: 'never',
          amazonPay: 'never',
          klarna: 'never',
        },
      });
      element.on('ready', ({ availablePaymentMethods }) => {
        if (!disposed) setAvailable(availablePaymentMethods?.applePay === true);
      });
      element.on('loaderror', () => {
        if (!disposed) setAvailable(false);
      });
      element.on('cancel', () => {
        if (!disposed) onBusyChange(false);
      });
      element.on('confirm', async (event) => {
        if (disposed || disabledRef.current) {
          event.paymentFailed({ reason: 'fail' });
          return;
        }
        onBusyChange(true);
        void trackEvent('purchase_entry_clicked', {
          path: window.location.pathname,
          entry: 'apple_pay',
          mode: 'standard',
          planId: productId,
        });
        try {
          const result = await checkout.loadActions();
          if (result.type !== 'success')
            throw new Error('wallet_confirmation_unavailable');
          const confirmation = await result.actions.confirm({
            expressCheckoutConfirmEvent: event,
          });
          if (confirmation.type === 'error')
            throw new Error('wallet_confirmation_failed');
          // Credits are granted by the signed server webhook; never by this callback.
        } catch {
          event.paymentFailed({ reason: 'fail' });
          if (!disposed) {
            toast.error(t('checkout_failed'));
            onBusyChange(false);
          }
        }
      });
      element.mount(mount.current);
    };
    void init().catch(() => {
      if (!disposed) setAvailable(false);
    });
    return () => {
      disposed = true;
      element?.destroy();
      onBusyChange(false);
    };
  }, [
    userId,
    productId,
    currency,
    key,
    locale,
    isShowPaymentModal,
    onBusyChange,
    t,
  ]);

  return (
    <div
      data-apple-pay-checkout
      aria-hidden={!available}
      inert={!available || disabled || undefined}
      className={cn('w-full', !available && 'h-0 overflow-hidden opacity-0')}
    >
      <div ref={mount} />
    </div>
  );
}
