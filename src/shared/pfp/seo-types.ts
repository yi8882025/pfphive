/**
 * Keyword map types. Every indexable gallery page (category or tag) is one
 * SeoPage. Internal links are generated ONLY from these records, so every
 * link points at an indexable page and uses its keyword-rich anchor text.
 */

export type Faq = { q: string; a: string };

export type FilterChip = {
  /** shown text, e.g. "Girl" */
  name: string;
  /** sample count shown on the chip */
  count: number;
  /** id of an indexable SeoPage this chip links to; omit for a plain filter */
  link?: string;
};

export type SeoPage = {
  /** unique id; equals the URL slug: /pfps/<id> for categories, /tag/<id> for tags, 'banners' for /banners */
  id: string;
  kind: 'category' | 'tag' | 'banners';
  /** the one target keyword, lower case, e.g. "dark anime pfp" */
  keyword: string;
  /** secondary phrasings this page also answers (never another page's keyword) */
  secondary: string[];
  /** <title> without the brand suffix; ≤ 52 chars; starts with the keyword */
  title: string;
  /** meta description, 130–155 chars, contains the keyword once, ends with a reason to click */
  description: string;
  /** H1 split so the last words get the gradient accent: `${h1} <accent>${h1Accent}</accent>` */
  h1: string;
  h1Accent: string;
  /** short anchor text used when OTHER pages link here, e.g. "Dark anime pfps" */
  anchor: string;
  /** 2–3 paragraphs, 150–220 words total, specific and useful; no fluff, no keyword stuffing */
  intro: string[];
  /** a practical guide block: heading + 3 items (title + 1–2 sentences) */
  guide: { heading: string; items: Array<{ title: string; text: string }> };
  /** 3–4 FAQs specific to this page (not generic site FAQs) */
  faq: Faq[];
  /** parent category id (tags only) */
  parent?: string;
  /** 4–6 related SeoPage ids for the "Keep exploring" block */
  related: string[];
  /** sub-filter chips for the gallery (6–9) */
  chips: FilterChip[];
  /** sample stats */
  count: number;
  banners: number;
  /** which tool panel a tag page shows */
  tool?: 'generate' | 'invisible';
  /** cover art for cards: one of chibi | cyberpunk | manga | fantasy | pastel | retro | hero */
  art: 'chibi' | 'cyberpunk' | 'manga' | 'fantasy' | 'pastel' | 'retro' | 'hero';
  /** CSS filter used ONLY while sample images are in place */
  tint?: string;
};
