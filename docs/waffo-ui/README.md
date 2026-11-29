# Waffo configuration and purchase UI handoff

Date: 2026-10-05 (Asia/Shanghai). Baseline: `71d94d7bee42fd90687004400ee2ad5ea71dc020`. Branch: `codex/waffo-pricing-ui`.

## Cancellation integration gate (follow-up)

The user explicitly chose to keep PRs #55 and #56 independent and receive an integration patch. **Do not deploy this UI branch as a complete Waffo integration.** The unsafe timestamp-free Waffo cancellation write has been removed. Until the supplied patch is applied with A's helper present, Waffo cancellation refuses the action without calling the remote provider or changing the local subscription. Other providers retain the existing active/trialing policy.

- Waffo `past_due` now has a cancel entry in current-plan and history views. All six locales include an overdue status and a truthful payment-failure explanation instead of the former cancellation-date message.
- [waffo-cancellation-integration.patch](waffo-cancellation-integration.patch) changes only B's cancellation page. Apply it **after** A's new `cancelWaffoSubscription` helper is present. The action rechecks the signed-in owner; A then validates provider, ownership and allowed states, executes cancellation and reconciles a versioned authoritative provider snapshot using the webhook/renewal transaction path. Repeated/terminal cancellation is handled by A. B performs no Waffo state/date write.
- Exact helper contract: `cancelWaffoSubscription({ subscriptionNo: string, userId: string, provider: PaymentProvider }, database = db()): Promise<Subscription>`, exported by `src/shared/models/waffo-payment.ts`. The action passes the current authenticated user's ID and server-configured Waffo provider, never a browser-provided owner or period.
- Patch application: `git apply --check docs/waffo-ui/waffo-cancellation-integration.patch`, then `git apply docs/waffo-ui/waffo-cancellation-integration.patch`. A's helper and all its model/schema prerequisites must be integrated first. Do not replace the refusal with the old unconditional write.
- Actual preview failure is documented in [vercel-failure-3157f66.md](vercel-failure-3157f66.md): empty effective database URL stops the migration before Next.js compilation. B did not change the build/database setup. Preview database configuration remains an external integration blocker.

## Scope

- Admin Waffo settings: new-checkout switch, explicit test/prod environment, merchant/store IDs and environment-specific product mapping. The private key has no editable field and is never part of form data sent to the browser. Its setting name is registered for environment resolution. The admin only shows whether the server environment key is configured.
- Only `waffo_enabled` is in the source public whitelist. `waffo_checkout_ready` and `waffo_subscription_ready` are server-derived booleans that require the server secret and the relevant complete mapping. A production Vercel deployment rejects test-mode readiness. `paypal_checkout_ready` is also derived from enabled server client ID/secret, with production mode required on a production deployment. These are local integration checks, **not proof of Waffo merchant approval or payment success**.
- Six-language pricing: legacy one-time USD 4.99/20, 12.99/60 and 29.99/150, 365 days; monthly USD 9.99/60, 19.99/160 and 39.99/400. Monthly IDs are `starter-monthly`, `store-monthly`, `catalog-monthly`, `interval=month`, `valid_days=31` only for compatibility. Actual monthly credit expiry must use the paid period end supplied by A.
- Monthly purchases allow only Waffo, require readiness, and never fall through to PayPal. One-time packs always open an explicit provider chooser, even when the default is Waffo and the legacy selection switch is off. Configured/enabled PayPal remains available independently of Waffo; its settings, icon, backend and historical orders are preserved. Monthly plans never offer PayPal. The original login modal and return flow are reused. Other purchase components retain their default-provider setting.
- Result page `/payment/result?order_no=…`: requires login, is excluded from public/CDN caching and search indexing, and checks the authenticated order API. At most 12 requests, 3 seconds apart, an 8-second individual timeout and a 60-second total budget; aborts when unmounted. Pending/network errors never imply success or automatically create another order.
- Billing exposes cancellation directly and reloads the authenticated user/subscription. Waffo cancellation requires the supplied integration patch and A’s atomic helper, as described above. No client-provided user/subscription object is trusted.
- Payments lists pending and refunded orders as well as paid orders and links Waffo orders back to their status. No changes to existing credits or orders are made by this UI branch.
- Pricing FAQ, homepage subscription FAQ, tool trust strip and six-language service terms agree on one-time/monthly choices, actual mode costs, period expiry, cancellation and refund requests. Other page structure and URLs remain intact.

## Backend contracts checked against A's working source

`GET /api/payment/status?order_no=…` returns **direct JSON**, not the legacy `{code,data}` envelope:

```json
{"status":"pending","credits":0,"currency":"USD","amount":999}
```

Allowed statuses: `pending`, `paid`, `failed`, `refunded`, `manual_review`. `amount` is integer minor units and `credits` a nonnegative integer. A must enforce session and order ownership and return 401 for session expiry. Only committed confirmed payment may produce `paid` and its credited amount. The UI does not infer success from URL parameters.

Checkout continues to use `POST /api/payment/checkout` with the existing `{code,data:{checkoutUrl}}` response. No provider token or private config is logged by the new UI.

A's provider command returns `PaymentSession.metadata.cancellationStatus`, but this command response has no provider version and must not be written directly by B. The integration patch delegates the entire operation to A's `cancelWaffoSubscription`, which uses the versioned provider snapshot and returns the latest reconciled record.

`WAFFO_PRIVATE_KEY` (lowercase fallback supported) is read only on the server. A's adapter currently requires an environment secret, so a historical database key alone does not advertise checkout readiness. The config name remains in `getAllSettingNames` so normal server config resolution works.

## Verification

- `tsx --test scripts/test-waffo-ui.ts`: 8 tests passed (environment isolation, missing credentials, incomplete/invalid mapping, secret field boundaries, strict result parsing, all six price/credit contracts, production/test readiness).
- TypeScript: passed after generating the MDX source map; the initial check before MDX generation reported existing missing generated types.
- Production build: `next build --webpack` passed after removing the fixture route and aligning the backend contracts. Final TypeScript and eight regression tests passed.
- Six local pricing routes (`en`, `zh`, `es`, `pt`, `vi`, `ja`): HTTP 200 with all three monthly product IDs.
- OpenCLI with the connected Chrome extension: desktop 1440px and mobile 390px screenshots, tab switching, three disabled monthly buttons without configured Waffo, one-time purchase opens the existing sign-in dialog. No horizontal overflow observed on desktop; inspected mobile screenshots fit the viewport.
- Public config endpoint without Waffo setup: only `waffo_checkout_ready=false` and `waffo_subscription_ready=false` returned for Waffo. Unauthenticated payment result redirects to sign-in with the exact order return URL.
- Controlled local result fixture: pending stopped at 12 requests and offered manual recheck; paid displayed USD 9.99 and 60 credits; failed/refunded/manual_review/error/auth showed their respective messages. Session expiry preserved the return URL. OpenCLI console capture reported no messages.
- ESLint could not run: this baseline uses ESLint 9 but has no `eslint.config.js/mjs/cjs`. No project-wide lint configuration was added in this scoped branch.

Screenshots in `screenshots/` are local UI evidence, not actual Waffo payments. Fixture screenshots carry an explicit simulation banner. The initial visual fixture used an envelope matching the then-current UI; after checking A's direct-JSON route, both UI and reproducible fixture were aligned to direct JSON. Strict parser tests cover that direct shape, and the final direct-JSON paid fixture was checked in Chrome (USD 9.99 / 60 credits). No live payment was made.

The development-only fixture source is retained in `fixtures/`, **outside routable application source**. To reproduce in a disposable local checkout, temporarily copy those two files into `src/app/[locale]/(landing)/waffo-ui-fixture/`, run the dev server with a localhost URL, and open `/waffo-ui-fixture?scenario=paid` (or another status). Remove that temporary route before building or publishing. It overrides only the fixture tab's status fetch; it does not create an API endpoint or real order.

## PayPal preservation follow-up

User explicitly required PayPal to remain selectable. Additional unit tests cover PayPal-only, Waffo-only, both, each provider not ready, default=Waffo with legacy select switch disabled, and monthly=Waffo only. The selection UI uses the same pure eligibility function as the purchase guard.

Chrome verification with the separate `provider-fixtures/` local fixture covered all three one-time combinations in 1440px desktop dialogs and 390px mobile drawers. PayPal/Waffo selection callbacks returned the chosen provider; the monthly fixture showed only Waffo and its channel explanation. Provider fixture screenshots are simulated local UI checks, with a visible banner; drawer animations were disabled only in the fixture for stable viewport screenshots. No real checkout request is sent by this fixture. Mount its two files temporarily as `waffo-providers-fixture` only in a disposable dev checkout; use `?scenario=paypal`, `waffo`, `both`, or `monthly`, then click Open payment choices. Remove it before builds/publishing. None of these fixture routes is shipped.

## Explicitly unverified / coordinator integration checks

- No real Waffo merchant credentials, checkout, renewal, notification, refund or cancellation was exercised. Production approval, live products and taxes are not validated here.
- The two branches remain independent. A temporary combined source tree with the patch passed 29 tests and a webpack production build; it was not an authenticated browser end-to-end or real merchant run. Apply the integration patch during the reviewed integration, then verify the full browser flow.
- Admin settings persistence and authenticated billing against a real database were not exercised. No production database or config was read or written.
- The adapter must enforce one active subscription, exact amount/product/ownership matching, credit idempotency and true period-end expiry. UI readiness is supplementary, never a security boundary.
- Photo restoration code was not changed. The original sign-in dialog was checked; a new photo upload plus cross-provider login was not repeated in this UI-only test.
- No merge, deploy or production enablement was performed. Coordinator owns main-directory `.rankup` updates.


## Reproducing the follow-up checks

B's `node_modules` is now a real ignored dependency directory, not a temporary symlink. Pin pnpm 10 for the existing lockfile; local pnpm 11 ignores the legacy `pnpm.overrides` setting and rejects frozen installation. No package or lockfile changes were made.

```sh
npx --yes pnpm@10.18.3 install --frozen-lockfile
./node_modules/.bin/tsx --test scripts/test-waffo-ui.ts
./node_modules/.bin/tsc --noEmit
./node_modules/.bin/next build
```

The follow-up UI suite has 9 passing tests, including Waffo overdue cancellation eligibility, all non-Waffo status restrictions, and all six locale messages. The final independent branch passed the default Turbopack production build. Installation generated the MDX map normally.

A separate temporary source tree combined A's backend with B's UI and applied the patch successfully. It passed:

```sh
DATABASE_PROVIDER=sqlite ./node_modules/.bin/tsx --test tests/waffo-payment.test.ts scripts/test-waffo-ui.ts
./node_modules/.bin/next build --webpack
```

Result: **29/29 tests** (A's 20 + B's 9), plus a successful combined production build. The database tests create disposable local SQLite databases. Provider responses are synthetic. The 12-connection test holds six remote cancellations while six connections process newer renewal/terminal snapshots; all returned subscriptions remain canceled with the newer period, credits grant once per payment, and repeated cancellation does not repeat the completed remote command. Additional cases cover equal timestamps, stale terminal snapshots, ownership, missing versions and delayed provider state. These are real database concurrency tests, not merchant network tests or a live browser action test.

The final temporary verification used A's committed `05a8e77b6801fba43158946f8d55303736afa78c`, including the added past-due cancellation and delayed-paid-renewal tests. Exact SHA-256 source fingerprints:

- `src/shared/models/waffo-payment.ts`: `090c5abc23bc02c81b0f697c0b9d806db90a94cb705d8deac0cc56d46f6fc01d`
- `tests/waffo-payment.test.ts`: `38d44854af047491801af096013f868e892b696e8bc0af58c16e5bbbb09abffc`
- Patched cancellation page: `7a2d7d2e982ed4bb7d7a03c63768e2c1d277faa342cee8401d99be2594a5bdcf`

Integration must use A's commit containing these tested changes or rerun the checks if the helper changes. The UI eligibility helper still preserves legacy trialing behavior; A's Waffo helper currently supports active/past_due and idempotent pending/terminal states. No Waffo trial product is advertised.
