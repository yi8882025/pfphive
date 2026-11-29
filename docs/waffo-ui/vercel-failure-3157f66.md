# PR 56 preview failure evidence

Read on 2026-10-05 via authenticated local Vercel CLI 62.0.0. Deployment: `dpl_AoYsJdMVEPehWMGXRrmuMdNvaC19`; commit: `3157f66`.

The connector returned 403 for team `y-ds`; the local CLI successfully read the actual build log. No deployment, environment change or database write was performed.

Relevant log excerpt:

```text
2026-10-05T13:25:52.467Z Cloning ... (Branch: codex/waffo-pricing-ui, Commit: 3157f66)
2026-10-05T13:25:58.459Z Using pnpm@10.x based on project creation date
2026-10-05T13:25:59.584Z Lockfile is up to date, resolution step is skipped
2026-10-05T13:26:01.670Z Done in 3s using pnpm v10.28.0
2026-10-05T13:26:01.696Z Running "pnpm vercel-build"
2026-10-05T13:26:02.109Z drizzle-kit migrate --config=src/core/db/config.ts && tsx scripts/init-rbac.ts ... && next build
2026-10-05T13:26:02.485Z Error Please provide required params for Postgres driver:
2026-10-05T13:26:02.487Z [x] url: ''
2026-10-05T13:26:02.726Z Error: Command "pnpm vercel-build" exited with 1
```

The build stopped at database migration, before RBAC initialization or Next.js compilation. `package.json`, `pnpm-lock.yaml`, `vercel.json` and `src/core/db/config.ts` are unchanged from B's baseline `71d94d7`. The baseline config defaults DATABASE_PROVIDER to postgresql and DATABASE_URL to an empty string. The log proves an empty effective URL for this preview; it does not prove the production database type, or whether preview DATABASE_PROVIDER was set explicitly.

Resolution belongs to preview environment/database setup and A's database compatibility work. Use a separate non-production database and reviewed migrations; do not bypass migrations to conceal the failure or attach a production database for UI testing. The remote build remains failed/unverified until rerun successfully. Local Next.js compilation is a separate check.
