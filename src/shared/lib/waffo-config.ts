import { PFP_MONTHLY_IDS, PFP_ONE_TIME_IDS } from '@/config/pfp-pricing';

/** Safe to import in server configuration and isolated tests; never returns secrets. */
export function validateWaffoSettings(configs: Record<string, string>) {
  const enabled = configs.waffo_enabled === 'true';
  const environment = configs.waffo_environment || 'test';
  if (!['test', 'prod'].includes(environment))
    throw new Error('Invalid Waffo environment');
  let mapping: Record<string, Record<string, string>> = {};
  if (configs.waffo_product_ids?.trim()) {
    try {
      mapping = JSON.parse(configs.waffo_product_ids);
      if (!mapping || Array.isArray(mapping) || typeof mapping !== 'object')
        throw new Error();
      for (const [env, products] of Object.entries(mapping)) {
        if (
          !['test', 'prod'].includes(env) ||
          !products ||
          Array.isArray(products) ||
          typeof products !== 'object'
        )
          throw new Error();
        if (
          Object.values(products).some(
            (id) => typeof id !== 'string' || !/^PROD_[A-Za-z0-9]+$/.test(id)
          )
        )
          throw new Error();
      }
    } catch {
      throw new Error(
        'Waffo product mapping must contain test/prod objects with PROD_ product IDs'
      );
    }
  }
  if (
    enabled &&
    (!/^MER_[A-Za-z0-9]+$/.test(configs.waffo_merchant_id || '') ||
      !/^STO_[A-Za-z0-9]+$/.test(configs.waffo_store_id || '') ||
      !configs.waffo_private_key?.trim() ||
      !Object.keys(mapping[environment] || {}).length)
  ) {
    throw new Error(
      'Configure the Waffo merchant, store, server private key and products before enabling purchases'
    );
  }
}

/** Local integration readiness, not a claim about external merchant approval. */
export function getWaffoCheckoutReadiness(
  configs: Record<string, string>,
  deploymentEnvironment?: string
) {
  const unavailable = { checkout: false, subscription: false };
  if (
    configs.waffo_enabled !== 'true' ||
    !['test', 'prod'].includes(configs.waffo_environment) ||
    (deploymentEnvironment === 'production' &&
      configs.waffo_environment !== 'prod')
  )
    return unavailable;
  try {
    validateWaffoSettings(configs);
    const products = JSON.parse(configs.waffo_product_ids)[
      configs.waffo_environment || 'test'
    ];
    return {
      checkout: PFP_ONE_TIME_IDS.every((id) => !!products?.[id]),
      subscription: PFP_MONTHLY_IDS.every((id) => !!products?.[id]),
    };
  } catch {
    return unavailable;
  }
}
