'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/shared/components/ui/button';
import { getAvailablePaymentProviders } from '@/shared/lib/payment-choices';
import { cn } from '@/shared/lib/utils';
import { Button as ButtonType } from '@/shared/types/blocks/common';
import { PricingItem } from '@/shared/types/blocks/pricing';

import { ApplePay } from './apple-pay';

export function PaymentProviders({
  configs,
  callbackUrl,
  loading,
  setLoading,
  pricingItem,
  onCheckout,
  className,
}: {
  configs: Record<string, string>;
  callbackUrl: string;
  loading: boolean;
  setLoading: (loading: boolean) => void;
  pricingItem: PricingItem | null;
  onCheckout: (item: PricingItem, paymentProvider?: string) => void;
  className?: string;
}) {
  const t = useTranslations('common.payment');

  const [walletBusy, setWalletBusy] = useState(false);
  const [paymentProvider, setPaymentProvider] = useState<string | null>(null);

  const handlePayment = async ({ provider }: { provider: string }) => {
    if (!provider) {
      toast.error('please select payment method');
      return;
    }
    if (!pricingItem) {
      toast.error('please select a pricing item');
      return;
    }

    onCheckout(pricingItem, provider);
  };

  const details: Record<string, { title: string; icon_url?: string }> = {
    paypal: { title: 'PayPal', icon_url: '/imgs/icons/paypal.svg' },
    waffo: { title: 'Waffo' },
    stripe: { title: 'Stripe', icon_url: '/imgs/icons/stripe.png' },
    creem: { title: 'Creem', icon_url: '/imgs/icons/creem.png' },
  };
  const providers: ButtonType[] = getAvailablePaymentProviders(
    configs,
    pricingItem
  ).map((name) => ({
    name,
    ...details[name],
    onClick: () => handlePayment({ provider: name }),
  }));

  return (
    <div
      className={cn(
        'flex w-full items-center gap-2',
        'flex-col justify-between',
        className
      )}
    >
      {pricingItem?.interval === 'one-time' &&
        providers.some((provider) => provider.name === 'stripe') && (
          <ApplePay
            item={pricingItem}
            disabled={loading || walletBusy}
            onBusyChange={setWalletBusy}
          />
        )}
      {pricingItem?.interval === 'month' && (
        <p className="text-muted-foreground text-sm">
          {t('monthly_waffo_only')}
        </p>
      )}
      {!providers.length && (
        <p className="text-muted-foreground text-sm">{t('unavailable')}</p>
      )}
      {providers.map((provider) => (
        <Button
          key={provider.name}
          variant="outline"
          className={cn('w-full gap-2')}
          disabled={loading || walletBusy}
          onClick={() => {
            if (!provider.onClick || !provider.name) {
              toast.error('invalid payment method');
              return;
            }

            setPaymentProvider(provider.name);
            provider.onClick();
          }}
        >
          {provider.icon_url && (
            <Image
              src={provider.icon_url}
              alt={provider.title || provider.name || ''}
              width={24}
              height={24}
              className="rounded-full"
            />
          )}
          <h3>{provider.title}</h3>
          {paymentProvider === provider.name && loading && (
            <Loader2 className="size-4 animate-spin" />
          )}
        </Button>
      ))}
    </div>
  );
}
