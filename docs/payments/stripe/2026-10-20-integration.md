# Stripe integration — 2026-10-20

## Official plan and account scope

The official `stripe@openai-curated` plugin is installed and its authenticated Stripe app exposes `stripe_implementation_planner`. The accepted plan is `iguide_61VbhztjrMob6Ta6D41R2D23Xpi4F`; no fallback skill installation was needed. The app connection is scoped only to the dedicated Ghost Mannequin Tool sandbox, `acct_1USJrDR2D23Xpi4F` (livemode false). The separate live merchant is `acct_1USJboJiEmhsoxnD`; the pre-existing zombiecouplevideos merchant was not modified.

Use hosted Checkout Sessions for existing USD prepaid credit packs: 20/$4.99, 60/$12.99, 150/$29.99, with the existing 365-day expiry. Prices and entitlements come from the server catalog. Keep Waffo as the production default and PayPal available. Each provider independently collects its own payments; no card forwarding or shared card vault.

Enable one-time invoice creation and persist the hosted invoice link. Fulfill only after verified paid Checkout events or authenticated server retrieval; never treat the browser redirect as payment evidence. Verify the raw-body signature, test/live mode, order, user, session, amount and currency. Use stable order idempotency keys and atomic ledger claims.

For future Stripe monthly sales, the plan uses flat-rate monthly Billing, upfront payment, Customer Portal payment-method updates and period-end cancellation, without midcycle upgrades or a card-required signup trial. Standard recovery emails/Smart Retries are the planned starting point. Current monthly products remain Waffo-only until cross-provider pending-checkout reservation, paid-period renewal, cancellation and failure acceptance are complete. The provider cancellation adapter now schedules period-end cancellation and uses Price recurring fields, but this alone does not qualify monthly Stripe sales as accepted.

Tax registration/collection obligations have not been determined. No paid optional tax, fraud, or Managed Payments product is enrolled by this integration. Dynamic payment methods remain dashboard-controlled for the USD catalog. The current official Node SDK is pinned to 23.0.0, with its default API version 2026-09-30.endive; webhook endpoints must use the matching version.

## Actual sandbox acceptance

A real application signup and `/api/payment/checkout` request created session `cs_test_a156N9r27cym9ijfmdFSBn7ENisjvWaPOqlh5QmNJKIGyJKCc8N2nEWNk3`. Stripe's documented test card was entered on hosted Checkout. No real card or charge was used.

- Stripe reported paid, USD499 minor units. The website order `87897746697075718` became paid.
- Official CLI delivery `evt_1USKOVR2D23Xpi4FFntHNel2` reached the website webhook with HTTP200; `invoice.payment_succeeded` also returned200.
- One and only one active20-credit grant existed. An authenticated return URL reconciled to the payments page.
- Invoice `in_1USKOTR2D23Xpi4F6UxPQ8es` was paid; its hosted invoice URL was present in Stripe and saved on the local order.
- Two replays of the actual Checkout event payload, signed for the isolated local listener, each returned200 and left the single20-credit grant unchanged. These were controlled replay requests, not additional Stripe-origin deliveries.
- The website refund service issued actual test refund `re_3USKORR2D23Xpi4F052u3Tym`, succeeded for499 USD minor units; the original20 unused credits were reclaimed and the remaining balance for that order became0. Real refund webhooks returned200.

These results use a fresh local SQLite database and real Stripe sandbox network calls. They are not evidence of live payments or remote database concurrency. The bare-browser return initially lacked the scripted test buyer's login cookie and redirected to pricing; a separate authenticated callback request correctly redirected to settings/payments. Production login behavior has not been altered.

## Environment isolation and credentials

Two test secret keys appeared in tool output during dashboard inspection; both were immediately rotated before application use. Replacements were verified against their exact account IDs and stored only in owner-only temporary files, never committed or repeated in reports. The user-pasted sandbox secret is superseded. No live private key has been configured.

An empty Turso database, `ghost-stripe-sandbox-20261020-r6nk`, was created under the existing yi8882025 organization/default group, within its existing plan. Six migrations were applied after checking that it was empty, then an exclusive Stripe acceptance marker was written. Its token expires after7days. No production data was copied or migrated. Branch-scoped Preview settings are being configured for `codex/ghost-stripe`; Production and the Waffo preview branch are separate.

## Remaining acceptance

- Cloud preview build and deployed webhook verification.
- All three packs and failure/expiry flows on the deployed sandbox.
- Stripe monthly subscription safety and lifecycle acceptance before making monthly Stripe available.
- Finish live merchant verification, then configure distinct live credentials and a signed production webhook before enabling live Stripe.

Official sources: [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment), [webhooks](https://docs.stripe.com/webhooks), [one-time invoices](https://docs.stripe.com/payments/checkout/invoices), [period-end cancellation](https://docs.stripe.com/billing/subscriptions/cancel).
