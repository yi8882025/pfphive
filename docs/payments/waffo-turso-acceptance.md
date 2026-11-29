# Isolated Turso acceptance — 2026-10-05

A new empty database, `waffo-payment-sandbox-20261005-9eaa2665`, was created in the existing `yi8882025` organization and `default` group. The current starter plan reports a 100-database allowance, one existing database before creation, zero plan price and disabled overages. No plan change, production connection, data copy or database clone was used.

The current authenticated browser session was used for official Turso Platform API calls. Temporary session authorization remained in process memory. The new database token is scoped to this database only and expires after seven days. The local handoff directory has mode 0700; `receipt.json` and `preview.env` have mode 0600. Credential contents are not committed or printed. The coordinator has the local paths for preview setup; no application/merchant deployment configuration was changed by this task.

The official Drizzle libSQL migrator has applied 0000, 0001 and 0002 to this remote database. A separate read-only check confirmed three migration journal entries and the payment-test ownership marker. This avoids reapplying baseline SQL when the preview build invokes migrations again.

## Reproduction

Local (always uses a fresh temporary file database, never inherited DATABASE_URL):

```sh
node scripts/run-waffo-payment-tests.mjs
```

Dedicated remote database (receipt must be the deliberately provisioned empty sandbox):

```sh
node scripts/run-waffo-payment-tests.mjs --remote-file /absolute/private/receipt.json
```

The receipt has `purpose: "waffo-payment-acceptance"`, `databaseName` beginning with `waffo-payment-sandbox-`, `createdEmpty: true`, the corresponding `libsql://` Turso URL, its database-scoped `authToken`, and a random UUID `safetyToken`. It must be an owned regular absolute file with mode 0600. Do not put production credentials in this file.

Before any migration/fixture write, the harness reads table metadata. A nonempty database without the exact ownership marker and safety token is rejected. No cleanup/drop procedure exists. Subsequent runs retain prior fixtures and use a new unique run prefix. The two guard tests verify sandbox URL/identity checks and non-destructive rejection of a populated unknown database. PayPal responses remain mocked; database transport is real and passes through only to the dedicated test database.

The runner removes inherited database credentials, redacts receipt secrets/JWTs from output and bounds execution to ten minutes. `--test-name-pattern` supports targeted retries. Concurrency helpers may replay the entire idempotent operation after an explicit socket/reset/timeout error, representing a retried delivery; they never retry an assertion failure or weaken accounting checks. The passing targeted run required no transport replay, as confirmed by its log. Remote failures remain failures; the suite does not substitute a local database. Normal state/grant assertions are identical for local and remote runs.

## Result status

- Local: 28 tests passed (26 payment regressions plus two isolation guard tests), TypeScript and local production build passed.
- Remote migration: all three migrations applied; journal and ownership marker independently read back.
- Remote full suite: 21 of 22 tests passed in 540.4 seconds. The failed 12-connection cancellation case reported `UND_ERR_SOCKET` (peer closed the connection), not a ledger assertion failure. Both payment-grant concurrency cases, real rollback/refund/period cases and all three PayPal packs passed against the actual remote database. The first targeted rerun also hit `UND_ERR_SOCKET` during the initial transaction, before the competing requests began. A subsequent targeted run passed the cancellation case in 75.2 seconds, including all 12 independent connections and final accounting/state assertions. Thus all original 20 payment cases have a remote passing result across these runs; the first full suite is retained as 21/22, not relabeled as a single clean full run. The two isolation guard cases run on a separate in-memory database even when the payment suite is remote.
- Historical checkout-resume follow-up (superseded by actual browser acceptance): two targeted cases passed against the remote database in 96.6 seconds, covering original-session restoration for pending/unpaid/not-yet-materialized orders and protection against a racing successful payment. The initial attempt failed in setup with `UND_ERR_CONNECT_TIMEOUT`; it remains recorded as failed. The successful run reports three Node test entries because the filtered guard file contributes an empty file entry; only two actual payment cases ran. The subsequently added monthly pending variant and remaining three resume cases passed locally, not remotely. Logs remain at `/private/tmp/waffo-sdk-review/tests-turso-checkout-resume.log` and `/private/tmp/waffo-sdk-review/tests-turso-checkout-resume-retry.log`.
- Current retry behavior deliberately returns manual review for unresolved existing checkouts and never calls create-session. Its six local cases, including a late authoritative payment after review, pass. This replacement behavior has not been rerun on remote Turso; the historical synthetic recovery run above is not evidence that a cached cashier link is usable. See `waffo-checkout-recovery-limit.md`.
- Real Waffo sandbox payments/webhook integration are coordinator-owned; this suite uses synthetic provider responses.

The provider product query now uses `String!`, matching the coordinator's actual merchant sandbox schema. The checkout fixture asserts this contract and rejects reintroducing `ID!`.

Official references: [create database](https://docs.turso.tech/api-reference/databases/create), [database-scoped token](https://docs.turso.tech/api-reference/databases/create-token), [plan quotas](https://docs.turso.tech/api-reference/organizations/plans).
