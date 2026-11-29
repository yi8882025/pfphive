# PFPHive production checklist

## Choose the host

- **Vercel** has a Next.js config, function limits and a daily balance cron in vercel.json. Git deployments are disabled. Configure the canonical HTTPS domain and separate production and preview credentials. The current vercel-build package script only builds. Schedule migrations and RBAC initialization separately.
- **Docker** provides a Node standalone image. Pass NEXT_PUBLIC_APP_URL and SITE_INDEXABLE as build arguments and set the same values at runtime. Supply secrets at runtime. Check native sharp and libSQL bindings in the final image. The self-host directory adds a pinned image, Compose, nginx, TLS and a health check. Adapt its Ghost Mannequin hostnames, certificate paths, runtime env path, container names and cron configuration before use. Set VERCEL_ENV=production for production payment guards.
- **Cloudflare** has a Wrangler example and OpenNext scripts. The generator uses native sharp and server-side Node APIs. Workers compatibility for the full application is unverified.

## Provision before launch

1. Set NEXT_PUBLIC_APP_URL and AUTH_URL to the production HTTPS origin. Generate a unique AUTH_SECRET of at least 32 random bytes. Set SUPPORT_EMAIL and LEGAL_OPERATOR. Keep ANIME_LOCAL_MAIL and ANIME_LOCAL_STORAGE off. See .env.example for optional settings and script inputs.
2. The development SQLite file is work/pfphive.db. Use an independent production database. The current schema and migrations target SQLite. For Vercel use hosted libSQL with DATABASE_PROVIDER=turso, DATABASE_URL and DATABASE_AUTH_TOKEN. A single Docker instance can use sqlite with an absolute file URL on a writable persistent volume. Back up the database, run pnpm db:migrate with the production configuration, initialize RBAC, and verify gallery content and permissions. Keep development users, sessions, mail and private files out of production.
3. Configure R2 credentials, endpoint and buckets using docs/r2-setup.md. Keep originals and generated images in R2_PRIVATE_BUCKET with public access disabled. Use the public bucket/domain for public assets. Verify storage access with disposable objects and an expiry check on a signed URL.
4. Enable EMAIL_AUTH_ENABLED and EMAIL_VERIFICATION_ENABLED. Configure RESEND_API_KEY and RESEND_SENDER_EMAIL with a verified sending domain. Confirm receipt and callback origin for verification and reset.
5. Configure APIMART_API_KEY, PFP_CREDITS_PER_IMAGE and PFP_DAILY_BUDGET_USD before enabling paid generation. Set the balance alert recipient, threshold and CRON_SECRET if using the scheduled check. **Waffo remains pending** until merchant credentials, product mapping and webhook verification are ready.
6. Keep SITE_INDEXABLE off on previews. For launch set it to exactly true, rebuild, and verify robots.txt and sitemap.xml on the canonical domain. Submit the sitemap in Google Search Console after verification.

## Smoke test

- Open a published gallery and image detail, then check the canonical, language alternates and robots metadata on public, account and non-own-locale pages.
- Verify anonymous private-page redirects, denied admin access, and a 404 for /dev-inbox across locales.
- Register a fresh test account, verify by email, keep one session open, reset from another browser, and confirm the old session and password fail while the new password works.
- Check gallery assets, private storage ownership, credit balance and /api/health. Confirm payment availability matches the postponed Waffo configuration.
