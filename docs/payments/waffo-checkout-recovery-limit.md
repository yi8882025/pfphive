# Waffo checkout recovery limitation — 2026-10-05

## Evidence and conclusion

Coordinator browser acceptance reproduced an invalid/expired-link screen on two materialized orders after checkout retry returned the same session: a declined 20-credit order and a pending 150-credit order with no payments. Both were before their returned session expiration timestamps and before the 40-minute local retry cutoff. The first was created at 15:04:08 UTC with expiration 15:49:17 UTC and failed around 15:20 UTC; the second was created at 15:12:24 UTC with expiration 15:57:29 UTC. These are coordinator-reported live sandbox observations, not new merchant calls made by window A. Secret URLs/tokens and customer identifiers are omitted.

The pinned `@waffo/pancake-ts@0.25.0` implementation and current official source were checked. `checkout.authenticated.create` runs token issuance and create-session separately, then appends the new token to the returned checkout URL. The idempotency key applies only to create-session. The documented gateway behavior returns the first successful response for the same key within 24 hours; it does not re-execute or refresh the session. The public checkout resources inspected expose creation/plan-change methods, not a verified resume or session-liveness method. The old changelog also warns that cached responses may contain expired sessions.

This establishes that cached metadata is insufficient to assert cashier liveness. It does not establish the exact cause of the early invalidation: single-use consumption after entering the cashier is plausible but unconfirmed. A fresh token is not proof that the underlying checkout can be reopened. `orderMerchantExternalId` is attribution, not a documented uniqueness guarantee that makes a new session safe.

## Implemented boundary

- Initial checkout remains unchanged, with a fixed idempotency key and reservation.
- On an existing reservation, query and settle the original order first; return committed paid/refunded/failed results when available.
- Otherwise enter `manual_review`, retain the reservation and return an explicit reconciliation message. This includes pending/unpaid/declined orders and an empty provider query.
- Do not replay create-session, rotate its key, issue a replacement token or create a second order.
- Preserve the existing conditional 40-minute/expiry polling transition and protect racing terminal writes. A later authoritative payment still grants exactly once and releases the checkout reservation.

Six local retry cases cover these boundaries; all 28 tests, type checking and local production build pass. Earlier synthetic remote recovery assertions are superseded, not evidence of functional browser recovery. Genuine follow-up acceptance is coordinator-owned. Safe automatic recovery remains unavailable until an official operation or contract can prove continuation of the original payable order without another charge/order.

## Official sources inspected

- [Authenticated checkout implementation](https://github.com/waffo-com/waffo-pancake-sdk-ts/blob/main/src/resources/checkout-authenticated.ts)
- [Checkout resource](https://github.com/waffo-com/waffo-pancake-sdk-ts/blob/main/src/resources/checkout.ts)
- [Idempotency behavior](https://github.com/waffo-com/waffo-pancake-sdk-ts#idempotency)
- [API reference](https://github.com/waffo-com/waffo-pancake-sdk-ts/blob/main/docs/api-reference.md)
- [Changelog, 0.2.2 cached-session issue](https://github.com/waffo-com/waffo-pancake-sdk-ts/blob/main/CHANGELOG.md)
