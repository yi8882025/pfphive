/** Local configuration readiness; Stripe merchant approval is checked separately. */
export function isStripeConfigured(
  configs: Record<string, string>,
  deploymentEnvironment?: string
) {
  const secret = configs.stripe_secret_key?.trim() || '';
  const publishable = configs.stripe_publishable_key?.trim() || '';
  const mode = /^(?:sk|rk)_(live|test)_\S+$/.exec(secret)?.[1];
  return (
    !!mode &&
    publishable.startsWith(`pk_${mode}_`) &&
    publishable.length > `pk_${mode}_`.length &&
    /^whsec_\S+$/.test(configs.stripe_signing_secret?.trim() || '') &&
    (deploymentEnvironment !== 'production' || mode === 'live')
  );
}

export function isStripeCheckoutConfigured(
  configs: Record<string, string>,
  deploymentEnvironment?: string
) {
  return (
    configs.stripe_enabled === 'true' &&
    isStripeConfigured(configs, deploymentEnvironment)
  );
}
