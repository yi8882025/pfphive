# Waffo integration acceptance — 2026-10-05

This is an **incomplete acceptance record**, not approval to enable production payments. The user authorized release only after checks pass. The integration branch combines PRs #55 and #56 and applies the cancellation handoff patch. PayPal remains available for the existing one-time packs; production settings have not been changed.

## Actual merchant sandbox evidence

The logged-in merchant dashboard still reports that production is not enabled. Six test products were created and read back through the actual SDK/API, with USD pricing 4.99/12.99/29.99 and monthly 9.99/19.99/39.99. None was published to production. `scripts/waffo-sandbox-products.ts` provisions only explicit test credentials, identifies products by merchant metadata, and was rerun without creating duplicates. Credentials remain outside Git in restricted local files.

The application runs against a new local SQLite database. Test accounts use example.com addresses; site email delivery is not configured and no real card was used. The actual hosted Waffo cashier explicitly displays its sandbox banner and provides success/decline test-card buttons. Browser navigation, application API responses and local ledger reads were independently checked.

| Test | Evidence / result |
|---|---|
| 20-credit pack | Actual sandbox USD 4.99 payment, site order `87397913102342980`, exactly one 20-credit grant |
| 60-credit pack | Actual sandbox USD 12.99 payment, site order `87398091429920547`, exactly one 60-credit grant |
| 150-credit pack | Actual sandbox USD 29.99 payment, site order `87398950911085312`, 150 credits shown confirmed. After the initial driver timeout, the provider was queried as pending with no payments; returning to the already observed original cashier completed this same order without creating another session. Earlier abandoned order `87398173725645371` remains unpaid |
| Starter monthly | Actual sandbox USD 9.99 payment, site order `87398229967789360`, exactly one 60-credit grant; grant expiry equals provider period end |
| Monthly cancellation | Actual billing server action changed Starter to `pending_cancel`; period end and 60 usable credits remained unchanged, displayed expiry 2026-11-05 |
| Overlapping subscriptions | The same account could not create Store monthly while the paid canceled-renewal period was still open; no second checkout returned |
| Repeated reconciliation | Three concurrent status queries for each of the three paid orders returned paid; ledger still contained three grants totaling 140 credits |
| Full refund | Actual merchant sandbox refund of the 4.99 payment (`REF_5JT5IxsLSUofYG797uyHpO`); application status became refunded, the original 20-credit grant became revoked with zero remaining, other 120 credits remained usable |
| Store monthly | Actual sandbox USD 19.99 payment, site order `87398619183392508`, exactly 160 credits; cancellation via billing confirmed pending_cancel and kept the paid period |
| Catalog monthly | Actual sandbox USD 39.99 payment, site order `87398685209946135`, exactly 400 credits; cancellation via billing confirmed pending_cancel and kept the paid period |
| Order ownership | Catalog test account querying the first account's order received HTTP 404 |
| Unauthenticated order access | No-session HTTP request received 401 |
| Declined test card | Official sandbox Visa decline card displayed payment failed for order `87398747620602186`; ledger contained only the account's prior 400-credit monthly grant, no 20-credit grant. An initial browser-driver wait was inconclusive; the explicit failed cashier page was subsequently observed |
| Unresolved checkout retry | After backend `b3184e9`, retry of the same 20-credit order returned an explicit reconciliation message and no checkout URL; status became `manual_review`, credits stayed zero, and the actual result page showed Order needs review plus order number/contact link. The account still had only its original 400- and 150-credit grants, no extra order or 20-credit grant |

The first successful payments were reconciled by the authenticated result-page query. **Actual inbound signed webhooks, payment without a success-page visit, and webhook replay are not yet verified.** Local mocked signature/concurrency tests do not replace these checks.

## Defects found through actual integration

1. Actual GraphQL rejects the SDK-documentation-style variable type `ID!` with `Unknown type "ID"`. Product lookup now uses `String!`, confirmed by live introspection and a successful checkout. The backend test fixture was updated to reject regression to `ID!`.
2. An abandoned cashier can already have a provider order with `status: pending` and no payments. The initial retry path sent the buyer to the processing page indefinitely. Backend commit `71890149b976830b37efa28456ac04047f9a8448` adds ownership/scope checks, same-session restoration and a 40-minute review cutoff. Its mocks pass, but actual orders `87398747620602186` and `87398950911085312` returned checkout links that the hosted page rejected as expired **before** their recorded `2026-10-05T15:49:17.115Z` and `2026-10-05T15:57:29.652Z` expiries. This remains an actual integration failure, sent back for investigation; do not substitute successful mocks for acceptance or create a second logical order to bypass it. The official SDK returns the cached session for the same idempotency key; refreshing the authentication token does not renew that session. Whether the hosted session is consumed on first entry is an unconfirmed explanation.

Final handling: `b3184e9` removes cached-link replay. A retry queries the authoritative payment first and sends unresolved orders to explicit manual review, retaining the reservation. Later authoritative payment is still accepted exactly once. The coordinator verified this behavior against the real declined order and its browser result page. **Automatic checkout recovery is not supported**; this deliberate limitation must remain visible in rollout review. See [recovery limitation](waffo-checkout-recovery-limit.md).

## Database, automated checks and build

- After merging final backend `b3184e9` and UI `ebe4c1e`, the coordinator independently reran all 28 backend/isolation and 9 UI tests: **37/37 passed**. The final combined production build completed successfully; TypeScript and diff checks passed. Build log: `/private/tmp/waffo-final-build.log`.
- Existing production configuration was read-only verified as Turso; no production SQL connection or migration was performed.
- A new separate Turso sandbox database was provisioned and its three migrations applied. See [remote database acceptance](waffo-turso-acceptance.md) for the actual network failures and targeted passing rerun; do not call the 21/22 first run a clean full-suite pass.
- The original PR preview failures were caused by missing preview database configuration before application compilation.

## Release gates still open

- Check genuine repeated refund delivery. All six SKU purchases now have actual hosted-sandbox success evidence; interrupted checkout now explicitly requires review, and automatic recovery of a consumed/invalid hosted session remains unsupported.
- Configure and verify an isolated Vercel preview with its own database, app URL/auth settings and **test-only** Waffo secret. The destination authorization question is pending: automatic approval rejected uploading Waffo/Turso secrets without explicit authorization for `y-ds/create-a-repository`, Preview branch `codex/waffo-integration`. No upload was executed.
- Configure actual test webhook delivery to that preview and check raw signature, automatic grants without browser return, replay, renewal success/failure and cancellation reconciliation.
- Before production rollout, review the additive migration and rollback against the then-current production release. Keep PayPal production credentials/settings unchanged. No production migration, merge or deployment occurred during this acceptance run.
- Merchant must complete production onboarding before Waffo real-money checkout can be enabled; production keys/products are not configured.

An attempted temporary Cloudflare tunnel was rejected by automatic approval because it would route order/signature data through an unauthorized destination. It was not started, no alternate tunnel was attempted, and the unused local bridge was stopped and removed. The intended test deployment uses the website's existing Vercel project after explicit destination approval.
