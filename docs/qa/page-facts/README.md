# Existing-page factual consistency — 2026-10-25

Base: main `128e0c710efe2c38fc4d1a88ba2c255ae9aa51b3` (production deployment `dpl_B4FpAhoTqkXNraodRA73BTSWvtTF`). Scoped to the existing pages and their six current locales; no new routes or replacement media.

## User-visible corrections

- Pricing titles and the Shopify pricing link describe one-time image unlocks and credit packs, matching the currently displayed catalog. The existing monthly SKU records and account compatibility data remain unchanged.
- Photography-cost article headers match the current approximately $0.10–$0.30 per Standard-generated image. The text distinguishes $0.50 unlocking an existing image from buying new generations; retries affect cost per usable result.
- Hanger batch copy now consistently uses Standard, 2 credits per generation: 10 images cost 20 credits; 200 images generated once cost 400 credits in 20 batches. Existing batching instructions remain in place. Retired Basic generation is no longer offered in the prose.
- Other existing localized landing pages and About pages no longer claim 1 credit per current generation. The Japanese AI-model price answer is corrected as well.
- The person-removal FAQ now accurately says Worn is supported by the ghost tool; the flat-lay alternative remains available. We did not disable a working capability or change prompts.
- Standard 2K generation and 2048-pixel-short-edge JPG exports are distinguished from historic Basic/1K examples. Original examples and their captions remain intact.
- Existing prompt/Photoshop guides gain contextual links to existing task pages. The comparison guide already had the conversion link, so it was left unchanged.
- The requirements guide links official platform sources. Etsy guidance retains actual unedited item photographs and does not present an AI image as a substitute for factual condition/measurement evidence. Current Amazon US category rules were not publicly reverified; the page says to check Seller Central.
- Four modified guides carry the actual revision date. Core landing-page Title/H1/descriptions, routes, canonicals and source assets are unchanged.

## Evidence for product facts

`src/config/apparel.ts`: Standard requests 2K and charges 2 credits. `parseProcessingMode` accepts Standard only (missing mode defaults to Standard); Basic remains for historical results, not new generation. The ghost config and `buildPrompt` both support Worn input. `src/shared/services/apparel.ts` documents output sizing and historical Basic/1K behavior. The original pricing catalog still contains the same IDs, amounts, quantities, validity and legacy entries.

Official sources read on 2026-10-25:

- https://help.shopify.com/en/manual/products/product-media/product-media-types
- https://help.etsy.com/hc/en-us/articles/115015663347-Requirements-and-Best-Practices-for-Images-in-Your-Etsy-Shop
- https://sellercentral.amazon.com/help/hub/reference/external/G1881 — shell/sign-in visible; current US category content was not independently reverified.

## Validation

- Production build and TypeScript compilation passed.
- 58 affected local production-built routes returned HTTP 200. Pricing titles, visible FAQ/FAQ JSON-LD agreement, batch credits, cost range, unlock wording, source resolution and reference links were checked where applicable.
- 14 existing locale/viewport checks passed, including six locales at 375 pixels and two 414-pixel checks. The existing script's navigation readiness was adapted to DOM content rather than waiting for all background image requests to become idle.
- 8 additional browser cases passed: six localized expanded Worn FAQs at 375 pixels and English batch-credit sections at 375/1440 pixels. Screenshots were inspected; no horizontal overflow.
- Six pricing catalogs, 30 core-page metadata sets and 14 article example references compare unchanged against base. No processing, payment, access-control or media files changed.
- No live model calls, customer account changes, orders, payments, recommendation sampling or index submission. Browser checks use anonymous local pages; phone layouts are emulation.

`verification.json` contains the route and viewport results. Full local HTML/screenshot evidence is retained in the calling task's `outputs/ghost-existing-page-facts-20261025/` directory. Dependency installation used the unchanged lockfile with pnpm 10; the local runtime is Node 24, matching the configured production runtime.

Release status: not yet released at this commit; production verification belongs to the later release record.
