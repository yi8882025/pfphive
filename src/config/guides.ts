/**
 * Long-form guides (content/pages/guides/<slug>.mdx).
 *
 * `published: false` = draft: the page works by URL for review, but it is
 * noindex, not linked from other pages and not in the sitemap. Flip it to
 * true once the text is approved.
 */
export interface Guide {
  slug: string;
  tool: 'ghost' | 'flatlay';
  published: boolean;
  /** Publication date from the original English MDX created_at frontmatter. */
  datePublished: string;
  dateModified: string;
  /** Shown first in the header menu and on the home page (5 at most). */
  featured?: boolean;
  /** A content revision can be limited to one locale. */
  dateModifiedByLocale?: Partial<Record<string, string>>;
}

export const guides: Guide[] = [
  {
    slug: 'what-is-a-ghost-mannequin',
    featured: true,
    datePublished: '2026-10-03',
    dateModified: '2026-10-03',
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'how-to-take-pictures-of-clothes-to-sell',
    featured: true,
    datePublished: '2026-10-03',
    dateModified: '2026-10-06',
    tool: 'flatlay',
    published: true,
  },
  {
    slug: 'apparel-photography',
    featured: true,
    datePublished: '2026-10-03',
    dateModified: '2026-10-06',
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'ghost-mannequin-ai-prompt',
    datePublished: '2026-10-03',
    dateModified: '2026-10-25',
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'photoroom-ghost-mannequin-alternative',
    datePublished: '2026-10-03',
    dateModified: '2026-10-03',
    dateModifiedByLocale: { en: '2026-11-06' },
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'ghost-mannequin-vs-flat-lay',
    datePublished: '2026-09-30',
    dateModified: '2026-10-02',
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'how-to-photograph-clothes-for-ghost-mannequin',
    datePublished: '2026-09-30',
    dateModified: '2026-10-02',
    dateModifiedByLocale: { en: '2026-10-06T12:00:00Z' },
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'clothing-product-photo-requirements',
    datePublished: '2026-09-30',
    dateModified: '2026-10-25',
    tool: 'flatlay',
    published: true,
  },
  {
    slug: 'how-to-shoot-clothing-flat-lay',
    featured: true,
    datePublished: '2026-10-01',
    dateModified: '2026-10-02',
    dateModifiedByLocale: { en: '2026-10-02T14:08:35Z' },
    tool: 'flatlay',
    published: true,
  },
  {
    slug: 'clothing-product-photography-cost',
    featured: true,
    datePublished: '2026-10-01',
    dateModified: '2026-10-25',
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'ghost-mannequin-service-vs-ai',
    dateModifiedByLocale: { en: '2026-11-06' },
    datePublished: '2026-10-02',
    dateModified: '2026-10-06',
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'flat-lay-clothing-photography-ideas',
    datePublished: '2026-10-02',
    dateModified: '2026-10-02',
    tool: 'flatlay',
    published: true,
  },
  {
    slug: 'ghost-mannequin-photoshop',
    datePublished: '2026-10-02',
    dateModified: '2026-10-25',
    tool: 'ghost',
    published: true,
  },
  {
    slug: 'mannequin-photography',
    datePublished: '2026-10-06',
    dateModified: '2026-10-06',
    tool: 'ghost',
    published: true,
  },
];
