import { ApparelSettings, ApparelTool } from './apparel';

/**
 * Keyword pages: one page per search intent, written for a single locale
 * in the words that market searches with (not a translation of another
 * page). Each one embeds the real tool with a matching preset, so it is a
 * working landing page, not a thin doorway.
 *
 * Content lives in src/config/locale/keywords/<locale>/<slug>.json.
 * Pages that answer the same intent in several locales share a `group`
 * and get hreflang links to each other; pages without a group are unique
 * to their market.
 *
 * Rules: a new page needs its own intent (no near-duplicates of the tool
 * pages or of each other), real local wording, and at least a few hundred
 * words that are specific to that intent.
 */
export interface KeywordPage {
  locale: string;
  slug: string;
  tool: ApparelTool;
  // several tools: the page shows a switch between them, `tool` first
  // (its text comes from the content's `tool_switch`)
  tools?: ApparelTool[];
  preset?: Partial<Pick<ApparelSettings, 'inputType' | 'background'>>;
  group?:
    | 'remove-mannequin'
    | 'white-background'
    | 'remove-person'
    | 'flat-to-3d'
    | 'remove-hanger';
  // how the use-cases hub and the menus file it: a photo problem, or a
  // marketplace / channel (then `platform` names it, see platforms.ts)
  kind: 'problem' | 'platform';
  platform?: string;
  // the before/after case shown as its thumbnail (apparel-examples.ts)
  example: string;
  // guides linked at the bottom when available in the current locale
  guides?: string[];
}

export const keywordPages: KeywordPage[] = [
  {
    locale: 'vi',
    slug: 'xoa-moc-treo-khoi-anh-quan-ao',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
    group: 'remove-hanger',
    kind: 'problem',
    example: 'G4',
  },
  {
    locale: 'zh',
    slug: 'remove-hanger',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
    group: 'remove-hanger',
    kind: 'problem',
    example: 'P3G',
  },
  {
    locale: 'es',
    slug: 'quitar-percha-foto-ropa',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
    group: 'remove-hanger',
    kind: 'problem',
    example: 'P3G',
  },
  {
    locale: 'pt',
    slug: 'remover-cabide-foto-roupa',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
    group: 'remove-hanger',
    kind: 'problem',
    example: 'P5G',
  },
  {
    locale: 'ja',
    slug: 'remove-hanger',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
    group: 'remove-hanger',
    kind: 'problem',
    example: 'G4',
  },
  {
    locale: 'pt',
    slug: 'flat-lay-para-manequim-invisivel',
    tool: 'ghost',
    preset: { inputType: 'flatlay' },
    group: 'flat-to-3d',
    kind: 'problem',
    example: 'G6',
  },

  // English: Shopify, Etsy and Amazon sellers
  {
    locale: 'en',
    slug: 'clothing-photo-editor',
    guides: [
      'how-to-take-pictures-of-clothes-to-sell',
      'clothing-product-photo-requirements',
      'ghost-mannequin-vs-flat-lay',
    ],
    kind: 'problem',
    example: 'D14G',
    tool: 'ghost',
    tools: ['ghost', 'flatlay'],
  },
  {
    locale: 'en',
    slug: 'remove-mannequin-from-photo',
    guides: [
      'how-to-photograph-clothes-for-ghost-mannequin',
      'clothing-product-photography-cost',
      'ghost-mannequin-vs-flat-lay',
    ],
    kind: 'problem',
    example: 'G1',
    tool: 'ghost',
    preset: { inputType: 'mannequin' },
    group: 'remove-mannequin',
  },
  {
    locale: 'en',
    slug: 'remove-hanger-from-photo',
    group: 'remove-hanger',
    guides: [
      'how-to-photograph-clothes-for-ghost-mannequin',
      'ghost-mannequin-vs-flat-lay',
      'how-to-shoot-clothing-flat-lay',
    ],
    kind: 'problem',
    example: 'G4',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
  },
  {
    locale: 'en',
    slug: 'white-background-clothing-photos',
    guides: [
      'clothing-product-photo-requirements',
      'how-to-photograph-clothes-for-ghost-mannequin',
      'clothing-product-photography-cost',
    ],
    kind: 'problem',
    example: 'G2',
    tool: 'ghost',
    preset: { background: 'white' },
    group: 'white-background',
  },

  {
    locale: 'en',
    slug: 'remove-person-from-clothing-photo',
    guides: [
      'how-to-shoot-clothing-flat-lay',
      'ghost-mannequin-vs-flat-lay',
      'clothing-product-photo-requirements',
    ],
    kind: 'problem',
    example: 'F5',
    tool: 'flatlay',
    preset: { inputType: 'worn' },
    group: 'remove-person',
  },
  {
    locale: 'en',
    slug: 'flat-lay-to-ghost-mannequin',
    guides: [
      'how-to-photograph-clothes-for-ghost-mannequin',
      'how-to-shoot-clothing-flat-lay',
      'ghost-mannequin-vs-flat-lay',
    ],
    kind: 'problem',
    example: 'G6',
    tool: 'ghost',
    preset: { inputType: 'flatlay' },
    group: 'flat-to-3d',
  },
  {
    locale: 'en',
    slug: 'etsy-clothing-photos',
    guides: [
      'clothing-product-photo-requirements',
      'how-to-shoot-clothing-flat-lay',
      'clothing-product-photography-cost',
    ],
    kind: 'platform',
    platform: 'etsy',
    example: 'F3',
    tool: 'flatlay',
    preset: { inputType: 'hanger', background: 'wood' },
  },

  {
    locale: 'en',
    slug: 'shopify-clothing-photos',
    kind: 'platform',
    platform: 'shopify',
    example: 'D14G',
    tool: 'ghost',
    preset: { inputType: 'hanger', background: 'white' },
    guides: [
      'clothing-product-photo-requirements',
      'ghost-mannequin-vs-flat-lay',
    ],
  },

  // Chinese: cross-border sellers (Amazon, Shopify, TikTok Shop)
  {
    locale: 'zh',
    slug: 'remove-mannequin',
    kind: 'problem',
    example: 'G1',
    tool: 'ghost',
    preset: { inputType: 'mannequin' },
    group: 'remove-mannequin',
  },
  {
    locale: 'zh',
    slug: 'amazon-clothing-main-image',
    kind: 'platform',
    platform: 'amazon',
    example: 'G2',
    tool: 'ghost',
    preset: { background: 'white' },
    group: 'white-background',
  },
  {
    locale: 'zh',
    slug: 'shopify-clothing-photos',
    kind: 'platform',
    platform: 'shopify',
    example: 'F1',
    tool: 'flatlay',
    preset: { inputType: 'hanger' },
  },

  {
    locale: 'zh',
    slug: 'remove-model-from-photo',
    kind: 'problem',
    example: 'F5',
    tool: 'flatlay',
    preset: { inputType: 'worn' },
    group: 'remove-person',
  },
  {
    locale: 'zh',
    slug: 'flat-lay-to-3d-ghost-mannequin',
    kind: 'problem',
    example: 'G6',
    tool: 'ghost',
    preset: { inputType: 'flatlay' },
    group: 'flat-to-3d',
  },
  {
    locale: 'zh',
    slug: 'tiktok-shop-clothing-photos',
    kind: 'platform',
    platform: 'tiktok',
    example: 'G4',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
  },

  // Spanish: Mercado Libre, Vinted, Wallapop and Instagram sellers
  {
    locale: 'es',
    slug: 'quitar-maniqui-de-foto',
    kind: 'problem',
    example: 'G1',
    tool: 'ghost',
    preset: { inputType: 'mannequin' },
    group: 'remove-mannequin',
  },
  {
    locale: 'es',
    slug: 'fotos-de-ropa-fondo-blanco',
    kind: 'problem',
    example: 'G2',
    tool: 'ghost',
    preset: { background: 'white' },
    group: 'white-background',
  },
  {
    locale: 'es',
    slug: 'fotos-de-ropa-para-vender',
    kind: 'problem',
    example: 'F1',
    tool: 'flatlay',
    preset: { inputType: 'hanger' },
  },

  {
    locale: 'es',
    slug: 'quitar-persona-de-foto-de-ropa',
    kind: 'problem',
    example: 'F5',
    tool: 'flatlay',
    preset: { inputType: 'worn' },
    group: 'remove-person',
  },
  {
    locale: 'es',
    slug: 'maniqui-invisible-desde-foto-plana',
    kind: 'problem',
    example: 'G6',
    tool: 'ghost',
    preset: { inputType: 'flatlay' },
    group: 'flat-to-3d',
  },
  {
    locale: 'es',
    slug: 'fotos-de-ropa-para-instagram',
    kind: 'platform',
    platform: 'instagram',
    example: 'F6',
    tool: 'flatlay',
    preset: { inputType: 'hanger', background: 'linen' },
  },

  // Brazilian Portuguese: Mercado Livre, Shopee, Nuvemshop and brechós
  {
    locale: 'pt',
    slug: 'tirar-manequim-da-foto',
    kind: 'problem',
    example: 'G1',
    tool: 'ghost',
    preset: { inputType: 'mannequin' },
    group: 'remove-mannequin',
  },
  {
    locale: 'pt',
    slug: 'foto-de-roupa-fundo-branco',
    kind: 'problem',
    example: 'G2',
    tool: 'ghost',
    preset: { background: 'white' },
    group: 'white-background',
  },
  {
    locale: 'pt',
    slug: 'fotos-de-roupa-para-brecho',
    kind: 'problem',
    example: 'F3',
    tool: 'flatlay',
    preset: { inputType: 'worn' },
  },

  {
    locale: 'pt',
    slug: 'tirar-pessoa-da-foto-de-roupa',
    kind: 'problem',
    example: 'F5',
    tool: 'flatlay',
    preset: { inputType: 'worn' },
    group: 'remove-person',
  },
  {
    locale: 'pt',
    slug: 'fotos-de-roupa-para-shopee',
    kind: 'platform',
    platform: 'shopee',
    example: 'G4',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
  },
  {
    locale: 'pt',
    slug: 'fotos-de-roupa-para-instagram',
    kind: 'platform',
    platform: 'instagram',
    example: 'F6',
    tool: 'flatlay',
    preset: { inputType: 'hanger', background: 'linen' },
  },

  // Vietnamese: Shopee, TikTok Shop, Lazada and Facebook sellers
  {
    locale: 'vi',
    slug: 'xoa-ma-no-canh-khoi-anh',
    kind: 'problem',
    example: 'G1',
    tool: 'ghost',
    preset: { inputType: 'mannequin' },
    group: 'remove-mannequin',
  },
  {
    locale: 'vi',
    slug: 'anh-quan-ao-nen-trang',
    kind: 'problem',
    example: 'G2',
    tool: 'ghost',
    preset: { background: 'white' },
    group: 'white-background',
  },
  {
    locale: 'vi',
    slug: 'chup-anh-quan-ao-ban-hang-online',
    kind: 'problem',
    example: 'F1',
    tool: 'flatlay',
    preset: { inputType: 'hanger' },
  },

  {
    locale: 'vi',
    slug: 'xoa-nguoi-mau-khoi-anh-quan-ao',
    kind: 'problem',
    example: 'F5',
    tool: 'flatlay',
    preset: { inputType: 'worn' },
    group: 'remove-person',
  },
  {
    locale: 'vi',
    slug: 'anh-trai-phang-thanh-3d',
    kind: 'problem',
    example: 'G6',
    tool: 'ghost',
    preset: { inputType: 'flatlay' },
    group: 'flat-to-3d',
  },
  {
    locale: 'vi',
    slug: 'anh-san-pham-tiktok-shop',
    kind: 'platform',
    platform: 'tiktok',
    example: 'G4',
    tool: 'ghost',
    preset: { inputType: 'hanger' },
  },

  // Japanese: Mercari, Rakuten, BASE and Shopify sellers
  {
    locale: 'ja',
    slug: 'remove-mannequin',
    kind: 'problem',
    example: 'G1',
    tool: 'ghost',
    preset: { inputType: 'mannequin' },
    group: 'remove-mannequin',
  },
  {
    locale: 'ja',
    slug: 'white-background-clothing',
    kind: 'problem',
    example: 'G2',
    tool: 'ghost',
    preset: { background: 'white' },
    group: 'white-background',
  },
  {
    locale: 'ja',
    slug: 'mercari-clothing-photos',
    kind: 'platform',
    platform: 'mercari',
    example: 'F3',
    tool: 'flatlay',
    preset: { inputType: 'hanger' },
  },
  {
    locale: 'ja',
    slug: 'remove-person-from-photo',
    kind: 'problem',
    example: 'F5',
    tool: 'flatlay',
    preset: { inputType: 'worn' },
    group: 'remove-person',
  },
  {
    locale: 'ja',
    slug: 'flat-lay-to-ghost-mannequin',
    kind: 'problem',
    example: 'G6',
    tool: 'ghost',
    preset: { inputType: 'flatlay' },
    group: 'flat-to-3d',
  },
  {
    locale: 'ja',
    slug: 'base-stores-product-photos',
    kind: 'platform',
    platform: 'base',
    example: 'F4',
    tool: 'flatlay',
    preset: { inputType: 'hanger', background: 'lightgray' },
  },
];

export const toolPaths: Record<ApparelTool, string> = {
  ghost: '/ghost-mannequin',
  flatlay: '/flat-lay',
};

export function findKeywordPage(locale: string, slug: string) {
  return keywordPages.find((p) => p.locale === locale && p.slug === slug);
}

// English addresses of Vietnamese slugs that Google showed for English
// "ghost mannequin generator" searches in launch week: they stay on the
// English tool page those searches were about
const rootLegacyTargets: Record<string, string> = {
  'anh-quan-ao-nen-trang': '/ghost-mannequin',
  'xoa-ma-no-canh-khoi-anh': '/ghost-mannequin',
};

/**
 * Where a keyword slug from another locale goes in `locale` (e.g. after
 * switching language): the page with the same intent in this locale, or
 * this locale's tool page when there is none. Never the slug's own locale,
 * which the visitor did not choose.
 */
export function crossLocaleTarget(locale: string, slug: string) {
  if (locale === 'en' && rootLegacyTargets[slug]) {
    return rootLegacyTargets[slug];
  }
  const other = keywordPages.find((p) => p.slug === slug);
  if (!other) return undefined;
  const sameIntent =
    other.group &&
    keywordPages.find((p) => p.group === other.group && p.locale === locale);
  return sameIntent ? `/${sameIntent.slug}` : toolPaths[other.tool];
}

export function keywordPagesFor(locale: string) {
  return keywordPages.filter((p) => p.locale === locale);
}

// locale -> path of every page in the same group, for hreflang
export function keywordPageAlternates(page: KeywordPage) {
  const paths: Record<string, string> = {};
  const members = page.group
    ? keywordPages.filter((p) => p.group === page.group)
    : [page];
  for (const p of members) paths[p.locale] = `/${p.slug}`;
  return paths;
}

export interface KeywordPageContent {
  metadata: { title: string; description: string };
  // short link text used in footers and related links
  anchor: string;
  breadcrumb: string;
  h1: string;
  subtitle: string;
  workflow_note?: string;
  generate_label: string;
  task_navigation?: { label: string; links: { title: string; href: string }[] };
  overview?: {
    title: string;
    answer: string;
    facts: { title: string; body: string }[];
    links: { title: string; href: string }[];
  };
  evidence?: {
    title: string;
    paragraphs: string[];
    links: { title: string; href: string }[];
  };
  sources?: { title: string; href: string }[];
  // pages with `tools`: the switch label and each tool's name and button
  tool_switch?: {
    label: string;
    items: Partial<
      Record<ApparelTool, { name: string; generate_label: string }>
    >;
  };
  sections: {
    id?: string;
    title: string;
    columns?: 2;
    paragraphs?: string[];
    items?: {
      title: string;
      body: string;
      link?: { before?: string; anchor: string; after?: string; url: string };
    }[];
    steps?: { title: string; body: string }[];
    links?: { title: string; href: string }[];
  }[];
  faq: { title: string; items: { question: string; answer: string }[] };
  related_title: string;
}

export async function loadKeywordContent(
  page: KeywordPage
): Promise<KeywordPageContent | null> {
  try {
    const mod = await import(
      `@/config/locale/keywords/${page.locale}/${page.slug}.json`
    );
    const { resolveApparelCopyFacts } = await import('./apparel-copy-facts');
    let content = mod.default;
    if (page.locale === 'en' && content.subtitle?.includes('[[outputRatios]]')) {
      const { englishAspectRatios } = await import('./english-apparel-copy');
      content = { ...content, subtitle: content.subtitle.replace('[[outputRatios]]', englishAspectRatios) };
    }
    return resolveApparelCopyFacts(content) as KeywordPageContent;
  } catch {
    return null;
  }
}

/** This locale's keyword pages with the text the menus and cards show */
export async function loadUseCases(locale: string) {
  return Promise.all(
    keywordPagesFor(locale).map(async (page) => {
      const content = await loadKeywordContent(page);
      return {
        page,
        url: `/${page.slug}`,
        anchor: content?.anchor || page.slug,
        description: content?.metadata.description || '',
      };
    })
  );
}

export type UseCase = Awaited<ReturnType<typeof loadUseCases>>[number];
