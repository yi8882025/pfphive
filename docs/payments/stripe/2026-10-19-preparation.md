# Stripe integration preparation — 2026-10-19

Status: implementation verified locally; merchant provisioning and end-to-end payment acceptance pending. Stripe is **not enabled on the live website**.

The user requested Stripe for Ghost Mannequin Tool and explicitly selected a new independent Stripe account. The authenticated browser currently opens a different existing merchant, `zombiecouplevideos`; no credentials, products or settings from that merchant have been reused or changed. Its homepage kept loading and its account-switcher did not open under mouse or keyboard automation. The user has been asked to open New account manually. No new account creation has been confirmed.

## Implemented scope

- Existing one-time packs: 20 credits / USD 4.99, 60 / USD 12.99, 150 / USD 29.99; existing validity and server-owned prices remain.
- A server-derived `stripe_checkout_ready` controls availability. Missing or mixed-mode credentials cannot advertise Stripe, and production rejects test keys. Public configuration exposes readiness only.
- Disabling new sales preserves reconciliation and refunds for previous Stripe orders. The checkout API and provider both reject disabled sales.
- Signed completed, asynchronous and expired Checkout notifications use the existing atomic order/credit settlement. Unknown verified events and failed invoices are acknowledged without granting credits. Checkout sessions and notifications must match the API key's test/live mode.
- Successful Stripe fulfillment requires matching user/order metadata and the persisted Checkout session ID. Stripe create requests carry a stable per-order idempotency key and server-owned references.
- Monthly subscriptions continue using the existing Waffo-only contract. No monthly allowlists, prices, default provider, PayPal/Waffo configuration, legal copy, customer data, database schema or case demonstrations were changed.

## Verification

- 7 new Stripe checks: incomplete/mixed/test credentials, server-derived availability, disabled sales/reconciliation, genuine SDK signature rejection, completed/delayed/unpaid/expired events, all three authoritative pack amounts and request references, and real local SQLite settlement with mismatches plus six concurrent duplicate deliveries.
- 9 existing payment configuration/UI checks, 34 Waffo/PayPal database/provider checks, and 17 refund checks passed: **67 total**.
- Initial local concurrency run hit `SQLITE_BUSY`. The final concurrency check explicitly retries only local lock errors, modeling webhook re-delivery after a non-2xx response; it confirms exactly one 20-credit grant. This does not claim remote Turso concurrency acceptance.
- Production webpack build and final TypeScript check passed. The initial pre-build type check lacked generated MDX source and caught a test literal type; generation and the literal fix resolved those failures.
- Tests use synthetic provider data, the real Stripe SDK signature verifier and fresh temporary SQLite databases. No real or sandbox merchant payment, notification delivery or refund has been performed.

## Remaining account and release work

1. Confirm creation of the independent Ghost Mannequin Tool account and its actual country/legal entity requirements. Obtain any missing factual merchant information from the user; do not invent it or copy another business's facts.
2. Complete merchant activation. Test mode is not proof of live charges/payouts readiness.
3. Obtain that account's matching test credentials and an isolated test endpoint. Do not save real keys in Git, project memory, tests, logs or chat. Store production secrets in the website's existing production secret store after acceptance.
4. Register `https://www.ghostmannequintool.com/api/payment/notify/stripe` for the production account only. For this one-time scope, select `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `refund.created` and `refund.updated`. Match the webhook API version to the repository's pinned Stripe SDK; do not silently upgrade event schemas.
5. Test an actual hosted sandbox checkout for each pack, failed/canceled payment, payment without the return page, duplicate delivery and refund/credit reclamation. Record delivery and ledger outcomes without payment tokens or customer identifiers.
6. Review and release only this isolated change, configure its production account and verify live readiness plus an explicitly coordinated real payment. Preserve Waffo as the existing default and PayPal as an available alternative unless the user requests otherwise. Update pricing/payment copy across all supported locales when Stripe is actually offered.

Official references: [Stripe's multiple-account instructions](https://support.stripe.com/questions/create-and-manage-multiple-stripe-accounts?locale=en-GB), [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment), [Stripe webhook guidance](https://docs.stripe.com/webhooks).
