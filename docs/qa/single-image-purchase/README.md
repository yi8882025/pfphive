# Single-image purchase and trial recheck — 2026-10-24

User request: verify trial pixel watermark, blocked downloads, paid unlocking of the original image and the three existing payment channels, with no real payment. Add a $0.50 single-image choice beside the existing $2.99 / 10-image pack.

The single-image product unlocks one server-validated, already completed owner image; it grants zero generation credits. Credit-pack purchases retain account-wide clean previews/downloads and their existing credit quantities. Prices of all three packs, balances, old orders/subscriptions, protected core metadata, examples/videos, languages and robots/GSC remain outside this change.

Channel constraints discovered by actual checks:
- Waffo production product creation rejects USD 0.50 with an explicit USD 1.00 minimum; no product was created and no mapping was modified.
- The dedicated Stripe sandbox rejects USD 0.50 because it converts to about HKD 3.92, below the HKD 4.00 minimum. No Checkout Session was created. The production settlement currency was not independently verified, so no claim is made that this is a production API result.
- Preserve the requested single-image price and conservatively offer PayPal only for it; credit packs retain Stripe/Apple Pay, PayPal and Waffo. No production secret bundle was downloaded; that action was rejected by automatic approval and was replaced with existing logged-in UI checks.

Implementation: signed receipt + server-owned image binding in checkoutInfo; exact-image entitlement; original remains private, watermark burned into preview bytes, every preview/single/ZIP read checks ownership and access. URL parameters do not grant access. Repeated callbacks do not add credits or duplicate image grants. A refunded single-image receipt no longer unlocks the image. Payment returns link to the existing image gallery.

Verification so far:
- 84 auth/credit/payment/refund regressions passed, extended PayPal adapter tests cover USD 0.50, signed completion and zero generation-credit grant.
- 10 isolated route/SQLite/Sharp scenario groups passed: real routes with controlled auth/storage/provider transport, ownership, authoritative price, pending/zero-value/forged flags, exact-image access and ZIP, paid original bytes preserved, watermark/error behavior.
- TypeScript and production build passed.
- Nine controlled desktop/Android/iOS browser states passed, including trial, pack-paid and single-paid access. Single-image direct PayPal checkout and the three pack providers were exercised without real orders or charges.

Official production release, real QA preview and uncharged cashier evidence will be recorded below. Synthetic tests are not real payment evidence; no production payment or refund is authorized.
