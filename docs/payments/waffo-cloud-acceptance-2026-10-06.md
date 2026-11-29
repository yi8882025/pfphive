# Waffo cloud acceptance — 2026-10-06

**Final status:** the repaired application at `25db5e6` passed cloud sandbox renewal, payment, refund and cancellation acceptance. Temporary hooks were removed and QA alias protection restored. Production is not released: the merchant still reports `prodEnabled: false`. The earlier phases below are retained as evidence, not current blockers. See the final acceptance section.

The user explicitly authorized placing the Waffo test private key and isolated Turso test credentials in the existing Vercel project `y-ds/create-a-repository`, Preview branch `codex/waffo-integration`. The earlier destination-authorization blocker is resolved. Production release remains conditional on complete acceptance.

Fourteen variables were configured only for that branch's Preview target. The database is the previously provisioned `waffo-payment-sandbox-20261005-9eaa2665`; no production database credentials were copied. The test instance disables PayPal locally while production PayPal stays unchanged. Secret values are not in this document or Git.

Source-upload inspection excluded `.env.local`, `.git`, `.next`, `.vercel` and `node_modules`. The initial CLI preview `dpl_A6jUd38vVF7CQDYh4V1CQXT1X1xT` failed before compilation because its build did not receive branch-scoped database variables. This is a failed deployment, not a successful acceptance result. The next attempt uses the repository branch deployment to ensure branch scoping.

Merchant read-only verification still shows production onboarding incomplete. No live credentials, products, production webhook, production migration or main-branch merge has been performed.

Git deployment `dpl_42URkX735gMwuE9DeDsXb7Hg9xvu` at commit `76ce629` reached **READY**. Its deployment URL is `https://create-a-repository-3dn0hac2t-y-ds.vercel.app`; the isolated test alias is `https://ghost-mannequin-waffo-qa.vercel.app`. Cloud compilation, TypeScript and role initialization succeeded. A read-only database check confirmed all three migration journal rows. Runtime public readiness returned Waffo checkout/subscription true and PayPal false, as intended for this isolated instance.

A protected-browser test account was created only in the sandbox database. A two-hour share link enabled browser verification without changing production protection; it did not admit server-to-server webhook requests. The link was explicitly revoked and the two task-owned browser sessions closed when pausing for the access decision. No Waffo webhook has yet been registered. Browser verification confirmed all three monthly prices/allowances; an unsigned notification reached the application through the protected session and was rejected with HTTP 500 and no credits.

Automatic approval rejected an alias-only protection exception because the platform setting has no built-in expiry and explicit authorization for that persistent security change was missing. No exception was applied. The user was asked whether to allow this single test alias to be public only during the current acceptance run, with protection restored afterward. Until answered, external notification/renewal acceptance remains blocked. No project-wide automation bypass or alternate tunnel was substituted.

Status at the earlier protected-preview phase: Preview deployed; actual webhook and renewal acceptance incomplete. Local combined acceptance remains documented in `waffo-integration-acceptance.md`.

## Authorized temporary access and actual notifications

The user subsequently authorized: “允许临时开放测试域名，验收后恢复保护”. An alias-only protection override was applied to the QA hostname; project-wide SSO protection and production aliases were not changed. Two temporary **test-mode** HTTP hooks were registered for this run: the normal notification path and that same handler with a diagnostic query parameter for duplicate-business-event verification. Both must be removed before restoring alias protection at the end of this run.

Actual cloud evidence at Preview `76ce629`:

| Scenario | Evidence | Result |
| --- | --- | --- |
| One-time payment without return | Site order `87402231743846906`, payment `PAY_2mNNBKxrAZfv3BP86Qr9R5`; delivery `88f919c1-20b4-44b3-abff-b7a81cb51164` HTTP 200 | One 20-credit grant; browser remained on provider success screen |
| Subscription first payment without return | Site order `87402282531258162`; payment `PAY_3Df86Gqz3SI0fWMJCbDsGb`; payment/activation deliveries both HTTP 200 | One 60-credit grant; activation did not grant twice |
| Partial refund | Refund `REF_32oFhJsPWjNYbJRwpPdDWo`, provider API USD 1.00; delivery `b96a8b98-289f-42b5-a79c-d8b38e59d07d` HTTP 200 | Original order manual review; 20 credits retained pending review |
| Duplicate actual signed business notifications | Site order `87402456184416502`, payment `PAY_0KAF3wOr1gZAxuuAYz2haT`; deliveries `146159fc-ecb5-43cd-a961-550bf3b582c2` and `da632eb7-daa0-4d38-9d6a-feee9e8a1045` both HTTP 200 | Exactly one 60-credit grant and one processed payment event |
| Declined sandbox card | Site order `87402766380653341`, cashier payment failed for USD 29.99 | No grant or paid transaction; local order remains created pending provider lifecycle |
| Full refund request | USD 12.99 requested once on the duplicate-notification order | Provider still processing at 17:48 UTC; not yet a successful-refund acceptance result |

The partial-refund merchant UI labeled the USD 1.00 refund as full even though the original payment was USD 4.99. The authoritative refund API amount was checked; this report does **not** claim a full refund for that transaction.

Two hooks demonstrate duplicate signed **business notifications**, not byte-for-byte replay of a captured HTTP request. Official dashboard manual resend is currently unavailable; raw signature headers were not exposed by the delivery query. Synthetic signatures are not represented as provider evidence.

### Renewal failure discovered by real acceptance

The actual merchant “simulate renewal success” action produced payment `PAY_5shjFPfAQJXINd323h5cp6` and two delivered notifications (payment succeeded / renewed). Both returned HTTP 200, but the new receipt was `manual_review` with `historical_period_requires_review` and no renewal grant. The payment was created on October 5 UTC while the simulator advanced the period into November. Creation time alone cannot establish a renewal's billing period, including legitimate early collection.

A second confirmed defect used `payload.id` alone for event deduplication. Subscription activation and renewal reused the same order ID, so the renewed event was incorrectly discarded despite a different event type and business event ID. HTTP success therefore did not establish successful business processing. Backend repair and targeted regression tests were requested; release remains blocked until the repaired build passes actual renewal/lifecycle acceptance.

Read-only audit helper: `scripts/waffo-sandbox-audit.mjs`. It requires external test configuration and isolated-database receipt files plus an explicit user and hook list, reads provider delivery metadata and local ledger state, and never triggers reconciliation. No secret inputs or raw payloads are saved in Git.


## Final acceptance on the repaired application

Backend fix `03039c8` was integrated as `25db5e6`. Independent combined tests passed **34 backend/isolation + 9 UI/configuration = 43/43**, including PayPal availability regression. Git Preview `dpl_9s4h6zGgzyV3gBT6bhvQru6MJR2R` reached **READY** after cloud compilation and TypeScript validation. The QA alias was explicitly verified as pointing to that deployment before retesting. No additional migration was needed for the renewal fix.

| Final scenario | Actual result and evidence |
| --- | --- |
| Fresh subscription first payment, without browser return | Root order `87403112359290152`, provider `ORD_3Gt1PL3ukaYkEgGJPrTj2O`, payment `PAY_0S1IWxw2PkbF9RfqOU27sp`; payment and activation notifications HTTP 200; one 60-credit grant |
| First renewal, before the simulated future billing period | Payment `PAY_7RUddT81HF3p4b1L4nx2by`; deliveries `362b355d-780a-4e6a-b4c9-997d692e32bd` and `420e5935-368c-480d-8e1b-d91968d4e859` HTTP 200; separate paid renewal receipt and exactly one 60-credit grant; expiry `1793901812000` matches precise provider period |
| Cancel active subscription through website | Fresh subscription becomes `pending_cancel`, provider `canceling`; delivery `b1cdf786-af22-43ea-829c-2462cc360acb` HTTP 200; both 60-credit grants retain their original expiry |
| Failed renewal | Confirmed merchant failure simulation on original cloud subscription; delivery `5154a039-751e-4176-9757-07351285719f` HTTP 200; local state `past_due`, no new credits |
| Cancel overdue subscription through website | Original cloud subscription can use Billing → Confirm Cancel; local `pending_cancel`, provider `canceling`; paid credits retained. This establishes the actual user cancellation path and provider result, not a claim that its delayed terminal cancellation notification was observed |
| Full refund and duplicate refund notifications | The pending refund completed at 18:00 UTC: `REF_1j8PzBHWssj0lVTPPHruRu`, USD 12.99. Deliveries `051b92cd-bf95-42fb-bff9-f5f4dcacbf61` and `c38f4bed-cdd3-413f-9727-554c2c1ef225` both HTTP 200. Original order is refunded, its 60-credit grant is revoked with zero remaining, and one refund adjustment was recorded |

Sanitized receipts are in `evidence/cloud-{refund,renewal,cancellation,past-due}-2026-10-06.json`. They were collected by the read-only audit helper and did not themselves trigger reconciliation.

### Simulator and release limits

Repeating compressed renewals on the *same* sandbox subscription within the same simulated date emitted a new payment notification but no new renewed notification. The previous renewed business event ID contained the date. Provider deduplication is a plausible explanation, not a proven implementation detail. The app correctly held that new receipt pending missing period evidence. A fresh subscription's first renewal supplied both notifications and passed. The earlier failed/manual-review and pending sandbox receipts were left intact rather than edited to make acceptance pass.

Manual resend is not available in the current provider dashboard, so actual duplicate-business-event testing used two hooks. Byte-identical signed HTTP replay was not observed. Terminal cancellation at the future paid-period end was not time-traveled; cancellation requests and retained entitlement were checked directly. All payments here were sandbox transactions, not live money. Production PayPal remains unchanged; its integration regression tests are not a new live PayPal charge.

### Cleanup and production gate

- Removed the two temporary test hooks and verified **zero remaining test hooks**. Historical deliveries remain available from the provider.
- Revoked the QA alias-only protection override and verified no remaining alias override. An unauthenticated request now returns **302 to Vercel authentication**. Project SSO stayed `all_except_custom_domains`; production aliases were unchanged.
- Closed both task-owned browser sessions. Both newly created cloud subscriptions are `canceling`; they are no longer set to renew.
- Merchant `prodEnabled` was still **false** at 2026-10-05 18:10 UTC / 2026-10-06 02:10 Asia/Shanghai. Live credentials/products/webhook and production database migration remain unconfigured. No merge to main or production deployment occurred.

Integrated draft review: [PR #57](https://github.com/yi8882025/Create-a-Repository/pull/57). Next step: merchant owner completes production onboarding; then provision the production-scoped configuration and perform controlled live acceptance before enabling Waffo publicly. Preserve PayPal throughout. The documented manual-review policy for interrupted checkout links still applies.
