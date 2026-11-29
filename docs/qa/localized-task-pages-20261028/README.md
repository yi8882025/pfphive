# Existing task pages: factual copy and localized navigation

Scope: clarify legacy examples, derive repeated public prices/credit counts from current billing quantities, repair content lastmod dates, and complete existing Portuguese, Japanese and Vietnamese task paths. No new page routes, media, generation capabilities, product amounts, credits, providers or renewal rules.

- Current Standard charge stays 2 credits; a $0.50 purchase unlocks an existing image and adds no generations. Labels identify Basic 1K samples as historical; current new generation is Standard 2K.
- Translation message loading and keyword content loading resolve the same numeric facts before rendering visible FAQs and JSON-LD. All five live one-time packs remain: 20/80/300/900/2400 credits at $2.99/$6.99/$14.99/$39.99/$99.99, valid 365 days.
- Three existing task pages per locale gain links to existing examples, input checks, costs and the correct output. Hanger-to-flat-lay links preserve locale and inputType=hanger. Worn-photo copy discloses reconstruction and possible remnants.
- Existing Brazilian resale/Shopee/Instagram pages link to matching input tasks. Japanese and Vietnamese hanger sections connect to existing local sales-channel pages. No platform endorsement or listing approval is promised.
- Ordinary HTML language links connect equivalent existing hanger/person/mannequin tasks. Canonicals, hreflang and slugs are retained.
- Narrow screens stack the two existing processing choices to avoid Portuguese text overflow; garment media is unchanged.
- sitemap-lastmod includes shared visible facts/examples. Numeric dependencies ignore unrelated rate-limit or English-heading changes. Legal/contact/guide dates remain tied to their own content. Content dates CI checks full Git history, including missing/stale entries; no build-time blanket refresh.

Validation before publication:

- Production compilation (Next.js webpack), TypeScript and whitespace checks pass.
- 13 focused checks: 3 shared-copy/checkout-integrity tests, 4 content-date tests, 4 existing build-orchestration tests, 2 existing five-pack/readiness checks.
- 51 local rendered pages: H1, actual prices, language, canonical, task anchors, visible FAQ and FAQ JSON-LD agree. All 167 sitemap URLs retain content-derived dates.
- 27 browser cases: Portuguese/Japanese/Vietnamese hanger/person/flat-lay at 320/390/1440px. No overflow or page errors; images load; anchor navigation retains a selected local file; hanger preset reaches the same-language flat-lay tool. Generation/payment requests are intercepted and remain zero.
- Public media, billing code and numeric checkout quantities in all six locales are unchanged from the actual live self-hosted release eab1e89. Its Waffo/PayPal fixes, five-pack checkout quantities, pack components and pricing-page structure are retained. Unapproved anonymous comparison 5e52e2b is excluded.

The initial Vercel release was not the live origin: Cloudflare serves the self-hosted image on 72.61.149.58. Deploy this integration with the existing dedicated Docker build and prewarmed-candidate procedure. Never run database migrations, expose runtime.env, or overwrite shared scripts for another pending release. Candidate and final public readback are recorded separately after deployment. No ChatGPT recommendation questions, generated images, orders or payments are part of this release acceptance. The existing recommendation campaign remains paused.
