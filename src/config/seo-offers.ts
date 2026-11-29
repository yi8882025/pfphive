import { envConfigs } from '@/config';
import { processingModes } from './apparel';
import pricing from './locale/messages/en/pages/pricing.json';

export const PRICES_LAST_UPDATED = '2026-11-15';
export const organizationId = `${envConfigs.app_url}/#org`;
export const organizationDescription =
  'Ghost Mannequin Tool is an AI web app for clothing sellers that turns garment photos into ghost mannequin and flat lay product images, with clothing recoloring and preset fashion models on the same account.';
// TODO: Add sameAs only after verified external brand profiles exist.
// TODO: Add legal operator details only when supplied by the owner.
export const creditPacks = pricing.page.sections.pricing.items.filter(
  (item) => item.group === 'one-time'
);
export function packOffers(url: string) {
  return creditPacks.map((pack) => ({
    '@type': 'Offer',
    name: `${pack.title}: ${Math.floor(pack.credits / processingModes.standard.creditsPerImage)} Standard images`,
    price: (pack.amount / 100).toFixed(2),
    priceCurrency: pack.currency,
    url,
  }));
}
export function aggregateOffer(url = `${envConfigs.app_url}/pricing`) {
  const offers = packOffers(url);
  return {
    '@type': 'AggregateOffer',
    lowPrice: Math.min(...offers.map((offer) => Number(offer.price))).toFixed(
      2
    ),
    highPrice: Math.max(...offers.map((offer) => Number(offer.price))).toFixed(
      2
    ),
    offerCount: offers.length,
    priceCurrency: offers[0].priceCurrency,
    offers,
    url,
  };
}
export function pricingProduct(url: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: envConfigs.app_name,
    description: organizationDescription,
    image: `${envConfigs.app_url}/logo.png`,
    offers: packOffers(url),
  };
}
