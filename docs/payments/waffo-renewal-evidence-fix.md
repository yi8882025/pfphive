# Renewal evidence and event deduplication — 2026-10-06

Actual sandbox acceptance exposed two backend assumptions: `subscription.activated` and `subscription.renewed` reused the same payload `id`, and an early simulated renewal was paid on October 5 while its period began November 5. The former caused the renewal state event to be skipped; the latter became `historical_period_requires_review` without a grant. A successful HTTP response was not sufficient evidence of credited renewal.

## Changes

- Event keys now include environment, store, event type and business `eventId`, with a v2 namespace. Old receipts remain intact but do not swallow new evidence-bearing events. Payment/grant unique keys remain unchanged, so replay after upgrade cannot double-credit an already paid transaction.
- Verified payment events retain payment ID and positive period number. Verified activated/renewed/recovered events retain period number and signed bounds. Only minimal evidence is stored in the existing TEXT `payment_event.outcome`; no raw request, signature, token or customer data is added, and no migration is needed.
- Evidence is joined within the original order transaction by provider order and period number. Payment success still must match the authoritative snapshot's identity, environment, product, currency, tax and actual charged total. The SDK still verifies raw signatures with unchanged keys/tolerance.
- Actual period notifications contain date-only bounds. These are never converted into guessed midnight expiry. A matching precise snapshot may refine them only if its `updatedAt` is no later than the signed period-event timestamp. A stale query can be completed later by a matching query, including on duplicate delivery or status reconciliation. Newer ambiguous snapshots remain unresolved; full precise signed periods can stand as their own bounds. Conflicting period evidence never selects an arbitrary winner.
- When a callback sees an advance renewal before either notification, it cannot grant the previous period's expiry merely because the new charge falls within the old period.
- Only matching-payment `awaiting_subscription_period`, `awaiting_verified_subscription_period`, or `historical_period_requires_review` holds may resolve. The historical review requires correlated signed evidence. Other manual-review reasons are untouched. Evidence, status update and unique grant commit atomically under the existing order lock.

## Validation and handoff

34 local tests pass, with TypeScript and local production build. Six new regressions use sanitized observed amounts/timestamps/period numbers, date-only webhook fields and reused payload IDs. Fixture signatures use generated keys and the actual SDK verifier, not provider secrets. Cases cover both event orders, 12 independent concurrent connections, repeated deliveries, legacy markers and historical holds, delayed authoritative snapshots, wrong period numbers, newer ambiguous snapshots, invalid amount/identity/environment/signature, and callback-before-notification ordering. All prior cancellation, refund and PayPal regressions remain passing.

No merchant, deployed code or isolated remote database was modified for this patch. These local regressions require follow-up genuine sandbox notifications after integration. An old manual-review receipt alone does not contain signed period evidence; a status poll cannot reconstruct a missing signed pair from unverified dashboard logs. It can recover only once the required verified evidence is available. Do not blanket-reset old manual-review orders or widen signature tolerance to force a replay.

Official contract: [correlate payment and period by order + periodNumber](https://docs.waffo.ai/api-reference/webhooks#correlating-a-payment-with-its-billing-period). Exact source observations are represented without merchant/customer identifiers in `tests/fixtures/waffo-renewal.ts`.
