import type { PricingItem } from '@/shared/types/blocks/pricing';

export function getAvailablePaymentProviders(
  configs: Record<string, string>,
  item: Pick<PricingItem, 'interval' | 'payment_providers'> | null
) {
  if (!item) return [];
  const allowed = (provider: string) =>
    (!item.payment_providers?.length ||
      item.payment_providers.includes(provider)) &&
    (item.interval !== 'month' || provider === 'waffo');
  return ['paypal', 'waffo', 'stripe', 'creem'].filter((provider) => {
    if (!allowed(provider) || configs[`${provider}_enabled`] !== 'true')
      return false;
    if (provider === 'paypal') return configs.paypal_checkout_ready === 'true';
    if (provider === 'stripe') return configs.stripe_checkout_ready === 'true';
    if (provider === 'waffo')
      return (
        configs[
          item.interval === 'month'
            ? 'waffo_subscription_ready'
            : 'waffo_checkout_ready'
        ] === 'true'
      );
    return true;
  });
}

/** Credential presence is a local check, not external merchant approval. */
export function isPayPalCheckoutConfigured(
  configs: Record<string, string>,
  deploymentEnvironment?: string
) {
  return (
    configs.paypal_enabled === 'true' &&
    !!configs.paypal_client_id?.trim() &&
    !!configs.paypal_client_secret?.trim() &&
    (deploymentEnvironment !== 'production' ||
      configs.paypal_environment === 'production')
  );
}
