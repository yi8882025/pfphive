# Ghost Mannequin Tool: AI apparel product photos

English-first site for clothing sellers with four tools on one account and
one credit pool:

- `/ghost-mannequin`: mannequin, hanger or flat lay photo → ghost mannequin
- `/flat-lay`: mannequin, hanger or worn photo → top-down flat lay
- `/clothes-color-changer`: one garment image → up to 6 colours (swatch,
  hex or presets), calibrated locally (`src/config/recolor.ts`,
  `src/shared/services/recolor.ts`)
- `/ai-fashion-model`: one garment image → up to 4 preset library models
  (`src/config/onmodel.ts`, `public/models/`); no uploads of people

Built on the ShipAny Template Two (Next.js 16 App Router, next-intl,
Drizzle, better-auth).

Brand: **Ghost Mannequin Tool** (formerly YDS; don't reintroduce it).
Domain: `https://www.ghostmannequintool.com`, set as `NEXT_PUBLIC_APP_URL`
in Vercel; nothing in the code hard-codes it. A production build fails if
that value is missing or a `*.vercel.app` address (`next.config.mjs`), and
`src/proxy.ts` sends the bare domain and the old
`create-a-repository.vercel.app` pages to it with a 308.

## Commands

```bash
pnpm install
cp .env.example .env.development   # then fill AUTH_SECRET
pnpm db:push                        # create tables in the local SQLite db
pnpm dev                            # http://localhost:3000
pnpm exec tsc --noEmit -p .         # typecheck
pnpm build                          # production build
pnpm rbac:init --admin-email=you@example.com   # roles + make an account admin
```

Schema changes: edit all three of `src/config/db/schema.{sqlite,postgres,mysql}.ts`
(`schema.ts` re-exports sqlite, which Turso uses), then
`pnpm db:generate` and commit the migration in `src/config/db/migrations`.
Vercel runs `pnpm vercel-build` (see `vercel.json`): migrate → rbac init →
next build.

After editing page text (messages `pages/*.json`, keyword pages, guides,
legal pages) run `node scripts/sitemap-lastmod.mjs` and commit
`src/config/sitemap-lastmod.json`: the sitemap's lastmod comes from it.

Format only the files you touched:
`npx prettier --single-quote --trailing-comma es5 --write <files>`
(there is no repo prettier config; running it on whole folders reformats
unrelated files).

## Where things are

- `src/config/apparel.ts`: tool options, output size (2048 px short edge),
  models and costs, rate limit, the prompt builder. The server builds all
  prompts; clients only send validated settings.
- `src/shared/services/apparel.ts`: private storage, the APIMart client
  (GPT Image 2.5, `gpt-image-2.5-ext` sunburst at 1K: $0.0085 an image,
  the hard cap is $0.01; the token-priced route can't meet it), post-processing
  with sharp (trim, pad to ratio, white or light gray background), My images
  queries, delete. No transparent background and no automatic neck check:
  either would add a second paid call. Sellers can add optional photos of
  the inside of the collar and another angle (free on this route).
- `src/app/api/apparel/*`: `upload`, `generate`, `query`, `download`,
  `delete`, and `storage-check` (admin-only self-check, returns a report of
  settings, R2 buckets and the APIMart key and balance).
- `src/themes/default/blocks/site/apparel-tool.tsx`: the tool UI.
- `src/themes/default/pages/tool-page.tsx`, `home.tsx`: page layouts; text
  comes from `src/config/locale/messages/{en,zh}/pages/*.json`.
- `src/config/apparel-examples.ts`: real before/after cases G1–G10, F1–F7
  and same-garment sets P1–P6 (one input, both tools). Add `before`/`after`
  image paths (in `public/examples/`) and they appear on the homepage and
  tool pages. Any difference from the input goes in `note` and is shown
  under the image; never publish an altered result without it. How they
  were made, prompts and costs: `docs/example-sources.md`.
- `src/config/guides.ts` + `content/pages/guides/*.mdx`: guides at
  `/guides/<slug>`. `published: false` = draft (noindex, unlinked).
- Site structure (hub and spoke): the header menu is built in
  `src/app/[locale]/(landing)/layout.tsx` (Tools / Use cases / Examples /
  Guides in all six languages / Pricing). `/use-cases` lists every keyword page
  (`kind: 'problem' | 'platform'` in `keyword-pages.ts`) and the
  platform rules in `src/config/platforms.ts` (text in
  `messages/<locale>/pages/use-cases.json`; only state what the
  platform's own help page says, and re-check against `source`).
  `/examples` shows every shot case with filters; `/guides` lists the
  published guides. Tool pages link down to their keyword pages, keyword
  pages link up to `/use-cases` (breadcrumb) and across to each other.
  Tool pages accept `?background=&aspectRatio=&padding=&inputType=`.
- `content/pages/*.mdx`: privacy policy and terms (`.zh.mdx` = Chinese).
- Admin settings fields: `src/shared/services/settings.ts`; Chinese labels
  in `messages/zh/admin/fields.json`.

## Rules that must hold

- **Privacy:** originals and results live only in the private R2 bucket
  (`r2_private_bucket`). Users get short-lived signed URLs; downloads go
  through the owner-checked `/api/apparel/download`. Never return provider
  (APIMart) result URLs or public URLs for customer images.
- **Credits:** `createAITask` consumes credits; setting a task to FAILED
  with its `creditId` refunds them. Every failure path must do that.
- **SEO:** en and zh are indexed in full; es, pt (Brazil), vi and ja index only
  the home, the four tool pages and pricing (`isIndexed` in `src/shared/lib/seo.ts`):
  their other pages are noindex, follow and left out of hreflang and the sitemap.
  On 2026-11-14 the user approved three explicit locale/path exceptions:
  `/ja/remove-hanger`, `/vi/xoa-moc-treo-khoi-anh-quan-ao`, and
  `/pt/remover-cabide-foto-roupa`. These are indexable, in the sitemap, and
  share hreflang with the English and Chinese hanger pages (x-default = English).
  All other small-language topic pages, including `/es/quitar-percha-foto-ropa`,
  keep the young-domain noindex policy.
  Each public page has its own metadata, canonical and exactly one H1; no
  `meta keywords`. Translated pages link to each other with hreflang
  (`getMetadata`, `languageAlternates` in `src/shared/lib/seo.ts`; x-default
  = English). Legal pages are translated into every locale
  (`content/pages/*.<locale>.mdx`). Guides are translated into all six languages; missing translations return 404 and must never fall back to English. Guide titles and CTAs use messages/<locale>/pages/guides.json. Signed-in
  pages (settings, My images, admin) are never indexable: crawlers get
  the sign-in redirect. Sitemap (`src/app/sitemap.ts`) lists
  every locale version with alternates, the keyword pages and published
  guides.
- **Keyword pages** (`src/config/keyword-pages.ts`, content in
  `src/config/locale/keywords/<locale>/<slug>.json`, served by the
  `[...slug]` route): one per search intent, written natively for that
  market (not translated), with the real tool embedded and preset. Same
  intent across locales = same `group` (gets hreflang). No near-duplicates
  of the tool pages or each other, no mass thin pages. Each locale's
  pages are linked from the footer ("use cases").
- **Copy:** don't claim free, unlimited or no sign-up. Trial credits are
  granted only after email verification (Google sign-in counts).
- **i18n:** every public UI string goes in `messages/<locale>` for all six
  locales, settings included (admin is en/zh only and falls back to
  English file by file, so a translated file must be complete). Server actions must not
  capture a translator function; resolve the text first.
- **Design tokens only** (`src/config/style/theme.css`, the only place
  colours are written): warm paper bg `#F6F2EB` / `#EEE7DD`, ink text
  `#29231F`, text-sub `#70645B`, primary copper `#A45238` (links, primary
  buttons; the `btn-blue` class name is historical and renders copper),
  brand `#BB795E` (logo copper: fills and focus rings only, never text),
  mint / warn plus their `-ink` text shades, and the dark band `night`
  `#1C1917` (pricing band, footer). The site is no longer blue; don't
  bring back the old blue palette. Every text pair passes WCAG AA; check
  contrast before adding a new one. Three shadows (hairline, raised,
  float); radii 8 / 12 / 16 / 24 / 999 px.
- **Type:** Inter for text and UI, Fraunces (`display-*` classes) for Latin
  headings, JetBrains Mono for small `eyebrow` labels. Chinese and
  Japanese headings switch to the sans stack, Vietnamese gets extra
  leading, es/pt headings hyphenate (all in `global.css`). Use the shared
  classes (`display-xl/lg/md/sm`, `lede`, `eyebrow`, `shell`, `section`,
  `btn btn-ink|btn-blue|btn-quiet|btn-light`, `link-u`) and the blocks in
  `themes/default/blocks/site/section.tsx`; don't hand-roll new sizes.
- **Motion:** animate only transform and opacity (CSS or `motion`), one
  easing (`--ease`), respect `prefers-reduced-motion`. Scroll reveals use
  CSS scroll timelines (`reveal`), never on the LCP image. No emoji icons.
  Gradients only as functional masks (shimmer, transparency checkerboard);
  frosted glass only on the sticky header, over an 85% opaque background.
- **Hosting:** Vercel or Docker (sharp does not run on Cloudflare Workers).
  Request bodies are capped at 4.5 MB on Vercel, so the tool resizes photos
  in the browser before upload.

## Docs for the owner

`docs/launch-setup.md` (checklist), `docs/vercel-deploy.md`,
`docs/r2-setup.md`.
