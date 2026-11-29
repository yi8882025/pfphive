# Ghost Mannequin Tool self hosting

The app runs as an isolated Docker service behind the existing OpenResty gateway.
Turso, R2, canonical URLs, authentication secret, product IDs and payment webhooks
stay unchanged. Never run `vercel-build`, database migrations, RBAC initialization,
or a database import as part of this host migration.

## Production release source

Use GitHub main and the running container's org.opencontainers.image.revision
label to identify the release. Build a clean committed tree, apply that full
commit SHA as the image revision, and test on the candidate port before switching.
After public verification, check that GitHub main and the running revision match.
Keep the previous image available for rollback. Record any rollback in GitHub
before starting the next release.

## Layout and limits

- Host: `31.97.70.54`; app: `/opt/ghostmannequin`; local upstream: `127.0.0.1:3038`.
- Releases: `/opt/ghostmannequin/releases/<release>`; `current` selects a release.
- Secrets: `/opt/ghostmannequin/shared/runtime.env`, root owned, mode `0600`.
  Compose reads raw `KEY=value` lines. Keep secrets out of images and source archives.
- Runtime: 1.5 CPU, 2 GiB memory, 256 processes; automatic restart and bounded logs.
- Build with the default Docker driver. Check available memory immediately before compiling and stop if it is below 6 GiB.
- Production must set `VERCEL_ENV=production` for the existing payment guards.
  Do not set `VERCEL`: self hosting requires Next's standalone output.
- `NEXT_PUBLIC_*` build values must match the canonical production site.
- libsql's dynamically loaded musl binding is explicitly included in the image.
  Update the Dockerfile's native binding version together with `pnpm-lock.yaml`.

## Release

Build only a reviewed source snapshot, excluding `.env*`, local database files,
credentials, and unrelated worktree changes. The dedicated Dockerfile executes
plain `next build --webpack`, without production credentials or database writes.

```sh
free -h
test "$(awk '/MemAvailable:/ {print $2}' /proc/meminfo)" -ge 6291456
docker buildx build --builder default --load --provenance=false \
  --label "org.opencontainers.image.revision=$REVISION" \
  -f deploy/self-host/Dockerfile -t "ghostmannequin:$REVISION" .
```

Set REVISION to the full source commit. Start a separate candidate on loopback port 3049 and verify the release there before switching the production container on 3038. Historical scripts are kept in /opt/ghostmannequin/shared/release-tools/; check their pinned revisions, ports and acceptance criteria for each release.

Before routing traffic, check `/api/health`, actual pages, public payment readiness,
database reads, private/public R2 signed reads and cleanup, image processing,
and signed non-financial Stripe notification verification. An HTTP liveness result
alone is insufficient. Real payment or image generation is not implied by these checks.

The nginx file adds only the two Ghost Mannequin hostnames. Run `nginx -t` before
a graceful reload. Keep app ports loopback-only. Trust client IP headers only from
Cloudflare's published IP ranges, and replace all incoming forwarded IP headers.
Only static site assets retain caching; HTML, auth, account and API responses use
`private, no-store`. Never use a Cloudflare Cache Everything rule for this site.

## DNS handoff and rollback

The user owns the DNS cutover. As of preparation, Cloudflare still points to Vercel.
After acceptance, replace the apex CNAME with an A record for `72.61.149.58`, and
change the existing `www` A record to the same IP. Enable the orange proxy on both.
Do not leave conflicting apex or www records. Preserve MX, SPF, Google/Waffo TXT,
CAA and unrelated wildcard records. Use Cloudflare Full (strict).

The prepared zone nameservers are `davina.ns.cloudflare.com` and
`randy.ns.cloudflare.com`. If a different Cloudflare zone is used, verify its own
assigned nameservers and copy the complete DNS record set before delegation.

Retain the old Vercel production deployment and domain aliases for rollback.
To roll routing back, restore DNS-only `www A 76.76.21.21` and apex CNAME
`6706135db27bca76.vercel-dns-017.com`. Do not roll the database back: both hosts share
the same live account/credit/order ledger. Vercel's exhausted free CPU allowance
can limit its availability as a fallback and should be checked before relying on it.

For app-only rollback, select a previously verified immutable image in the release
Compose `.env` and recreate only `ghostmannequin`; never restart unrelated services.

## Certificate maintenance

The independent certificate and ACME webroot live under
`/opt/1panel/apps/openresty/openresty/www/sites/ghostmannequintool.com`.
The initial certificate used DNS validation before cutover. The dedicated renewal
script uses HTTP webroot validation after cutover, runs daily via the site's own
cron file, and reloads OpenResty only when the certificate changes.
After DNS cutover, validate the HTTP challenge path through Cloudflare and run a
certbot staging dry run with the webroot authenticator. This cannot be validated
against public DNS while it still points to Vercel.

The Vercel balance cron had no production `CRON_SECRET`; it is not silently enabled
by this migration. Do not create a second active financial/notification job.

## Stale apparel tasks (batch 2, manual activation only)

The Vercel cron does not run on this host. After review/deployment, add a random
`APPAREL_CLEANUP_SECRET` (at least 32 characters) to the app's existing private
runtime environment. No schema migration is required. This endpoint only queries
existing provider jobs; it never starts a paid generation.

Create a root-readable curl config, e.g. `/opt/ghostmannequin/shared/cleanup.curl`
(mode `0600`), with the same secret substituted manually:

```text
url = "http://127.0.0.1:3038/api/internal/apparel-cleanup"
request = "POST"
header = "Authorization: Bearer REPLACE_WITH_APPAREL_CLEANUP_SECRET"
fail-with-body
silent
show-error
max-time = 280
```

Manual command (do not execute until authorized for production):

```sh
flock -n /run/ghostmannequin-apparel-cleanup.lock curl --config /opt/ghostmannequin/shared/cleanup.curl
```

Suggested root cron, every five minutes:

```cron
*/5 * * * * root flock -n /run/ghostmannequin-apparel-cleanup.lock curl --config /opt/ghostmannequin/shared/cleanup.curl >> /var/log/ghostmannequin-apparel-cleanup.log 2>&1
```

Each run takes at most 10 oldest pending/processing apparel tasks older than
10 minutes, and stops starting new work after four minutes. The existing query
reconciliation checks the provider once, finishes successful outputs in private
storage, or marks failed/timed-out jobs failed and refunds in the same transaction.
The task row lock protects concurrent polling and sweeps; terminal tasks cannot
be reverted or refunded twice. `generate` database-update errors leave a pending
row, so the next sweep can recover the debit even with no provider task ID.

Monitor nonzero curl exit codes, HTTP 500, `errors > 0`, and a repeatedly full
`processed: 10` batch (backlog). Keep logs rotated. For rollback, disable this cron
first, then roll back the app; no credit/database rollback is needed. Keep this
job separate from the existing balance/notification cron. No server change or
cron activation was performed as part of the batch-2 local work.
