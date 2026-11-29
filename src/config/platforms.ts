import { ApparelSettings, ApparelTool } from './apparel';
import { keywordPagesFor } from './keyword-pages';

/**
 * Marketplaces and channels shown under "by platform" on the use-cases
 * hub and the home page. Each locale lists the ones its sellers use.
 *
 * The requirement text lives in messages/<locale>/pages/use-cases.json
 * (platforms.items.<id>.specs) and must only state what the platform's
 * own help pages say. Rules were checked on `checked`; re-check them
 * against `source` before changing the copy.
 */
export interface Platform {
  id: string;
  // the tool and settings that match the platform's main image rules
  tool: ApparelTool;
  settings: Pick<ApparelSettings, 'background' | 'aspectRatio' | 'padding'>;
  source: string;
}

export const platformsChecked = '2026-10';

export const platforms: Record<string, Platform> = {
  amazon: {
    id: 'amazon',
    tool: 'ghost',
    settings: { background: 'white', aspectRatio: '1:1', padding: 'tight' },
    source:
      'https://m.media-amazon.com/images/G/39/help/Clothing_Styleguide_EN_AE._CB1198675309_.pdf',
  },
  shopify: {
    id: 'shopify',
    tool: 'ghost',
    settings: { background: 'white', aspectRatio: '1:1', padding: 'standard' },
    source:
      'https://help.shopify.com/en/manual/products/product-media/product-media-types',
  },
  etsy: {
    id: 'etsy',
    tool: 'flatlay',
    settings: { background: 'wood', aspectRatio: '1:1', padding: 'standard' },
    source:
      'https://help.etsy.com/hc/en-us/articles/115015663347-Requirements-and-Best-Practices-for-Images-in-Your-Etsy-Shop',
  },
  ebay: {
    id: 'ebay',
    tool: 'ghost',
    settings: { background: 'white', aspectRatio: '1:1', padding: 'standard' },
    source:
      'https://www.ebay.com/help/selling/listings/creating-managing-listings/add-pictures?id=4148',
  },
  tiktok: {
    id: 'tiktok',
    tool: 'ghost',
    settings: { background: 'white', aspectRatio: '1:1', padding: 'standard' },
    source:
      'https://seller-us.tiktok.com/university/essay?knowledge_id=481891871868714&lang=en',
  },
  mercadolibre: {
    id: 'mercadolibre',
    tool: 'ghost',
    settings: { background: 'white', aspectRatio: '4:5', padding: 'tight' },
    source:
      'https://vendedores.mercadolibre.com.mx/nota/requisitos-de-fotos-para-tops',
  },
  shopee: {
    id: 'shopee',
    tool: 'ghost',
    settings: { background: 'white', aspectRatio: '1:1', padding: 'tight' },
    source:
      'https://cdngarenanow-a.akamaihd.net/shopee/seller/seller_cms/d38d33a37423e15adf187c2b33b81813/OS%20Listing%20Requirements_07182019%20(1).pdf',
  },
  instagram: {
    id: 'instagram',
    tool: 'flatlay',
    settings: { background: 'linen', aspectRatio: '4:5', padding: 'standard' },
    source: 'https://help.instagram.com/1631821640426723/',
  },
  rakuten: {
    id: 'rakuten',
    tool: 'ghost',
    settings: { background: 'white', aspectRatio: '1:1', padding: 'standard' },
    source: 'https://service.rms.rakuten.co.jp/column/detail/26',
  },
  mercari: {
    id: 'mercari',
    tool: 'flatlay',
    settings: { background: 'white', aspectRatio: '1:1', padding: 'standard' },
    source: 'https://jp-news.mercari.com/contents/2583',
  },
  base: {
    id: 'base',
    tool: 'flatlay',
    settings: {
      background: 'lightgray',
      aspectRatio: '1:1',
      padding: 'standard',
    },
    source: 'https://baseu.jp/1487',
  },
};

// the platforms each market sells on, most important first
const localePlatforms: Record<string, string[]> = {
  en: ['amazon', 'shopify', 'etsy', 'ebay'],
  zh: ['amazon', 'shopify', 'tiktok'],
  es: ['mercadolibre', 'amazon', 'shopify', 'instagram'],
  pt: ['mercadolibre', 'shopee', 'shopify', 'instagram'],
  vi: ['shopee', 'tiktok', 'instagram'],
  ja: ['amazon', 'rakuten', 'mercari', 'base'],
};

/** This locale's platforms, each with its keyword page when there is one */
export function platformsFor(locale: string) {
  const pages = keywordPagesFor(locale);
  return (localePlatforms[locale] || []).map((id) => ({
    ...platforms[id],
    page: pages.find((p) => p.platform === id),
  }));
}

/** Tool URL that opens with the platform's settings already chosen */
export function platformToolUrl(platform: Platform, toolPath: string) {
  const q = new URLSearchParams({
    background: platform.settings.background,
    aspectRatio: platform.settings.aspectRatio,
    padding: platform.settings.padding,
  });
  return `${toolPath}?${q.toString()}`;
}
