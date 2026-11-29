# Task 22 — Standard-only first purchase

Status: release explicitly authorized by user on 2026-10-21; isolated implementation and local verification complete; production cutover in progress.
Baseline: c974035d3fb25b6bf277208afd13d7805729629d. PR #87.

## Final approved behavior

- Standard is the only selectable mode for all garment tools; new API requests reject Basic. 2K source, same 2048 px short-edge download, no watermark. Historical example media and old jobs retain their actual labels and original outputs.
- New accounts receive 2 credits after email verification, enough for 1 Standard image. The signup-only standard-only-v2 marker overrides the old configurable grant only for new users. Existing balances, existing orders, existing subscriptions and legacy unverified-account grant amounts are not rewritten.
- No payment-based Standard unlock: any available balance can be spent. New-account trial grants are consumed first. Debit and failure restoration remain atomic and preserve the original grant sources.
- One-time Starter $2.99 /20credits /10images; Store $6.99 /80credits /40images; Catalog $14.99 /300credits /150images. All purchased credits remain valid for365days. Stable SKU IDs remain credits-20/credits-60/credits-150.
- New monthly checkout is disabled. Existing subscription products, amounts, renewal/cancel handlers and account billing are preserved.
- Six existing languages, Starter CTAs, modal summaries and contextual cost guides reflect the same terms. Starter is recommended. No invented retry promise.
- Stripe and PayPal dynamically price from the server-owned catalog; Waffo fixed products require matching merchant-side amount/name/description updates before cutover.
- Standard estimated provider cost updated from stale $0.014 to public $0.03; actual reported job cost stays authoritative. Conservative revenue estimate is $14.99/300credits.

## Verification

81/81 isolated real-ledger, auth and provider-adapter regression tests passed. Stripe authoritative amount checks rerun separately:8/8. Local HTTP signup rejects injected legacy policy; Standard uses balance only; insufficient requests stop before provider invocation; monthly creation blocked. Desktop Chromium, Android Chromium emulation and iOS WebKit emulation each passed nine pack/provider checkout combinations, Standard-only interface, successful-result CTA and insufficient-credit CTA. Five frozen pages retain Title/H1/description. Local production webpack build and TypeScript check passed.

Transport for generation and payments was synthetic. These checks are not physical phone tests, real charges or live payment-fulfillment evidence. No card entry, charge or refund was performed. See test-summary.json, http-report.json and browser/report.json.

## Trial credits copy

New accounts can try 1 Standard image after email verification (2 trial credits). Google sign-in verifies your email automatically.

Trial and purchased images use the same Standard quality: 2K source and a 2048 px short-edge download, with no watermark. Buy a pack to create more images. Existing balances and orders stay unchanged.

## Contextual internal links added

| Source | Target | Anchor |
| --- | --- | --- |
| /ghost-mannequin | /remove-hanger-from-photo | remove the hanger |
| /flat-lay | /remove-hanger-from-photo | hanger-free product photo |
| /clothing-photo-editor | /remove-hanger-from-photo | remove a hanger from a clothing photo |
| /guides/clothing-product-photo-requirements | /remove-hanger-from-photo | remove visible hanger hardware |
| /guides/clothing-product-photography-cost | /remove-hanger-from-photo | hanger removal workflow |

No additional links to mannequin-photography were added. Existing related cards do not substitute for the contextual links above.

## llms.txt addition

```diff
+- [How to Take Pictures of Clothes to Sell](https://www.ghostmannequintool.com/guides/how-to-take-pictures-of-clothes-to-sell): Preparing, lighting and photographing clothing for resale listings and online stores.
```

The150-image cost example now uses one300credit pack: $14.99, no leftover credits. Fourteen guides and six languages remain; no new public pages or GSC actions. Examples/videos, contact, robots and sitemap sources are untouched.

## Production release

User explicitly approved: “只留 Standard，三个套餐 $2.99、$6.99、$14.99，新用户试用一张，三个支付渠道一起同步，改好直接上线。” This supersedes the earlier keep-amounts rule and resolves the earlier auto-review rejection. The rejected command never ran; no bypass occurred. This release adds only a nullable user-policy column to the schema and does not recalculate existing balances.

Production deployment and merchant readback evidence will be recorded in production-release.json. Automatic branch Preview lacked its own database environment; production credentials were not copied there.

## Repeatable checks

- node scripts/test-trial-purchase.mjs
- scripts/verify-task22-http.mjs (explicit local database guard)
- scripts/verify-task22-browser.cjs (Playwright, synthetic payment/generation transport)
