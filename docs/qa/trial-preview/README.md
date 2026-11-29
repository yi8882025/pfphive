# Trial preview and download access — 2026-10-24

Unpaid accounts now see a repeated diagonal brand watermark burned into image pixels. Single-image and ZIP downloads require an existing positive-value settled order (`paidAt` present). Purchasing a pack unlocks clean previews and downloads for the account, including an existing trial result; no regeneration or extra credit consumption is required. Credit balances, prices, orders, subscriptions and image retention are unchanged.

Output previews use an owner-checked, private/no-store API rather than a signed clean-output URL. This applies to fresh results, My images, enlarged/compare views, batch results and follow-up-tool source previews. Admin review remains separately permission protected. Watermark processing fails closed. Original images remain private and are not modified. Existing previously issued signed URLs retain their original short expiry; already downloaded files cannot be recalled.

All six languages now disclose the watermarked, preview-only trial before generation, on sign-in and pricing. Locked download actions open the existing $2.99 Starter selection with the existing three payment providers and purchase-entry tracking.

## Verification

- `node scripts/verify-trial-preview.cjs`: eight scenario groups passed using real application routes, entitlement queries, Sharp and SQLite, with controlled auth/storage. Includes unauthorized/other-user/deleted/incomplete/path tampering, unpaid single/ZIP rejection before storage read, created/zero-value order rejection, purchase unlocking the same result, no clean output signing, and fail-closed image errors. See controlled-report.json.
- `node scripts/test-trial-purchase.mjs`: 84 existing auth/credit/payment/refund regressions passed.
- TypeScript and full Next production build passed.
- `node scripts/verify-trial-preview-browser.cjs`: six desktop Chromium / Android Chromium / iOS WebKit simulated scenarios passed. Unpaid/paid states, watermark display, no trial download link, $2.99 Starter entry and all provider buttons, purchase-event tracking and no horizontal overflow or browser exceptions. These use controlled API/image/payment transport; no real payment was made. Screenshots and report in browser/.
- watermark-garment-sample.jpg uses the existing public demonstration image solely to inspect the watermark. Published examples and videos are untouched.

Production release and live checks are recorded below when complete. No real purchase is authorized or needed for this change.
