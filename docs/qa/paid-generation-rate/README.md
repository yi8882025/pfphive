# Paid generation rate limits — 2026-10-28

Paid credit-pack customers may reserve 200 images per rolling 10 minutes; other accounts retain 20. Single and batch requests share the same server-owned allowance, including queued reservations. A batch still contains at most 10 images with 3 browser workers. Existing purchase eligibility is reused. Batch admission checks the full Standard cost against active, unexpired credits on the server; every image is still atomically charged before any paid provider call. A higher frequency allowance never grants credits.

Only an explicit capacity rejection returns HTTP 429 and Retry-After. The response includes the allowance, occupied slots, requested batch size and estimated seconds until enough slots expire. Active queued reservations can renew, so retry rechecks capacity. Database failures return HTTP 503 and are not recorded as user rate-limit events. Invalid/expired leases have a separate error.

The tool displays a localized countdown, disables submission while waiting, enables manual retry at zero and never automatically submits. Service failures and generic gateway failures use separate messages. Failed batch reservation preserves prior results.

## Verification

- `node scripts/verify-apparel-rate.cjs`: 14 real SQLite cases passed, including paid/unpaid boundaries, exact waiting-time calculation, independent concurrent connections, lease renewal/expiry, single/batch parity, injected database faults with no credits charged and no false analytics events.
- `node scripts/verify-apparel-batch.cjs`: original upload → generation → query → ledger → ZIP flow passed. Fixtures now apply every migration, use the current Standard image cost and create a settled purchase for clean downloads. Provider failures refund exactly once. Other-owner downloads are blocked before storage reads. A two-request race with only one image worth of credits produces one provider call and a zero (never negative) balance; a subsequent request is rejected for insufficient credits. SQLite can reject the losing concurrent writer as busy, which is not reported as a rate limit.
- `scripts/verify-apparel-rate-browser.cjs`: 18 real-page cases passed: desktop Chromium, Pixel 7 Chromium, iPhone 13 WebKit and six languages at 320px, each in single and batch mode. Checks include countdown, button recovery, no automatic retry, distinct 503/502 handling, stale balance rejection in batch mode, no overflow and no page errors. API responses are controlled; no paid generation or payment was made. See browser/report.json and screenshots.
- Next.js webpack production build and TypeScript checks passed on main bd0072ac plus the user-requested 200-image follow-up.
- Source review confirms no schema migration or provider configuration change. Browser snapshots were visually reviewed on desktop and narrow mobile.

These are isolated logic and browser checks; they do not constitute a live provider/private-R2 load test.
