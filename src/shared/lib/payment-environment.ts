/** Persist the configured processing environment; never infer live from a paid label. */
export function checkoutEnvironment(
  provider: string,
  configs: Record<string, string>
) {
  if (provider === 'waffo')
    return configs.waffo_environment === 'prod' ? 'prod' : 'test';
  if (provider === 'paypal')
    return configs.paypal_environment === 'production' ? 'prod' : 'test';
  if (provider === 'creem')
    return configs.creem_environment === 'production' ? 'prod' : 'test';
  if (provider === 'stripe')
    return /^(sk|rk)_live_/.test(configs.stripe_secret_key || '')
      ? 'prod'
      : 'test';
  return null;
}
