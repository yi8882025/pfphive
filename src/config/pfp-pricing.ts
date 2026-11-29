/**
 * PFPHive catalog — the only products checkout sells. Amounts are server-side truth.
 * 1 credit = 1 AI image. Waffo product ids are mapped in admin config `waffo_product_ids`
 * ({"test": {"pfp-credits-30": "PROD_…", …}, "prod": {…}}).
 */
export type PfpProduct = {
  product_id: string;
  title: string;
  description: string;
  product_name: string;
  plan_name?: string;
  interval: 'one-time' | 'month';
  amount: number; // cents
  currency: 'USD';
  credits: number;
  valid_days: number;
  payment_providers: string[];
  featured?: boolean;
  perks: string[];
};

export const PFP_PRODUCTS: PfpProduct[] = [
  {
    product_id: 'pfp-credits-30',
    title: 'Starter',
    description: 'Try a few styles.',
    product_name: '30 AI pfp credits',
    interval: 'one-time',
    amount: 299,
    currency: 'USD',
    credits: 30,
    valid_days: 365,
    payment_providers: ['waffo'],
    perks: ['30 AI images', 'PFPs and banners', 'Credits last 12 months'],
  },
  {
    product_id: 'pfp-credits-100',
    title: 'Creator',
    description: 'Find your look and a matching banner.',
    product_name: '100 AI pfp credits',
    interval: 'one-time',
    amount: 699,
    currency: 'USD',
    credits: 100,
    valid_days: 365,
    payment_providers: ['waffo'],
    featured: true,
    perks: ['100 AI images', 'PFPs and banners', 'Credits last 12 months'],
  },
  {
    product_id: 'pfp-credits-300',
    title: 'Studio',
    description: 'For servers, friends and content.',
    product_name: '300 AI pfp credits',
    interval: 'one-time',
    amount: 1499,
    currency: 'USD',
    credits: 300,
    valid_days: 365,
    payment_providers: ['waffo'],
    perks: ['300 AI images', 'Lowest one-time price per image', 'Credits last 12 months'],
  },
  {
    product_id: 'pfp-monthly',
    title: 'Monthly',
    description: 'Fresh pfps every month.',
    product_name: 'PFPHive Monthly',
    plan_name: 'Monthly',
    interval: 'month',
    amount: 499,
    currency: 'USD',
    credits: 200,
    valid_days: 31,
    payment_providers: ['waffo'],
    perks: ['200 AI images every month', 'Cancel anytime', 'Unused credits expire each month'],
  },
];

export const PFP_ONE_TIME_IDS = PFP_PRODUCTS.filter((p) => p.interval === 'one-time').map((p) => p.product_id);
export const PFP_MONTHLY_IDS = PFP_PRODUCTS.filter((p) => p.interval === 'month').map((p) => p.product_id);
export const pfpProduct = (id: unknown) => PFP_PRODUCTS.find((p) => p.product_id === id);
export const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
