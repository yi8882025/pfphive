# AnimeAvatar AI — local integration

Independent ShipAny-based application, adapted from Ghost commit 0b37f5e. Original prototype and Ghost site are unchanged. Users, orders, credits and images live in this application's own database/storage. Purchasing is disabled at both UI and checkout endpoint.

## Run locally

Project: `/Users/yisir/Documents/Codex/animeavatar-saas`

`npm run dev` serves http://localhost:3108 (Chinese: /zh).
The current machine reuses Ghost's installed node_modules via a symlink. On another machine, install this repository's dependencies with pnpm; do not copy the symlink.

For a fresh database: copy `.env.example` to `.env.local`, set a new AUTH_SECRET, create work/, then run `npm run db:push` and `npm run rbac:init`. Create and verify a user, then assign super_admin with scripts/assign-role.ts. Configure the server-only APIMart API key and a positive anime_credits_per_image in the admin AI settings. Initial preview credits are configurable; they are not commercial pricing.

Development verification emails appear at /dev-inbox. This is a localhost-only development mailbox, not an outbound email provider. Files live under work/private; neither mailbox nor private files are served as public assets. Production disables these development mechanisms.

## Implemented

- en, zh, es, pt, vi, ja: navigation, studio, styles, pricing, gallery, results and errors.
- Email signup/verification/login, independent credits, private upload, APIMart image generation, progress polling, favorite/delete/download.
- Idempotent submission and debit, atomic failure refund, ownership checks, private admin previews.
- Responsive creation panel, live style preview, draft preserved through login, real empty/error states.
- Local preview grants 5 initial credits and uses 1 credit per generation; purchases remain closed.

## Verification

TypeScript and production webpack build passed. Six languages × eight public routes returned 200; translation key parity passed. Real APIMart request completed and PNG downloaded (using an existing illustration as test input; portrait identity fidelity was not evaluated). Ownership, favorites, deletion, duplicate submissions, concurrent refunds and terminal-state protection passed. Browser email sign-in reached the actual gallery with remaining credits.

Scripts: scripts/anime-smoke.mjs (add --live only when intentionally spending provider credits), anime-poll.mjs, anime-access-check.mjs, anime-ledger-check.ts, anime-locales-check.mjs. Test state and secrets are ignored under work/.

## Before public launch

Configure separate production database, private R2 storage, email sending and Google OAuth credentials/domain callbacks, privacy/terms/support details, and final pricing/credit policy. Complete real-photo quality and deployed end-to-end acceptance before enabling payments. This work has not been deployed. Robots currently disallow indexing.

## Integration references

- https://shipany.ai/docs/shipany-two/guide/architecture
- https://shipany.ai/docs/shipany-two/quick-start
- https://docs.apimart.ai/en/api-reference/images/gpt-image-2.5-ext/generation
