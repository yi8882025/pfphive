# Read-only deployment check — 2026-10-05

Project: `create-a-repository`, Vercel team `y-ds`. No environment values were modified, no database connection was opened, and no deployment or migration was triggered manually. The connected Vercel app returned 403 for this team; the existing local Vercel CLI authentication successfully read the same resources. No credential is included here.

## Failed PR build

- PR #55 commit: `839b8c25c8ca22bd0f010a56536fd4a0a494c657`.
- Deployment: `dpl_TV8PFUf69piNTVbWHVxLFTd47xsR`, state `ERROR`, error code `BUILD_UTILS_SPAWN_1`.
- [Build details](https://vercel.com/y-ds/create-a-repository/TV8PFUf69piNTVbWHVxLFTd47xsR).
- Build log: `drizzle-kit migrate --config=src/core/db/config.ts` exits before RBAC initialization and Next.js compilation. The error is `Please provide required params for Postgres driver: [x] url: ''`.
- Project environment metadata lists `DATABASE_PROVIDER`, `DATABASE_URL`, and `DATABASE_AUTH_TOKEN` only for `production`; no preview target or preview branch variant was present for those keys.
- The existing `vercel-build` script always runs migration first. With no preview `DATABASE_PROVIDER`, config falls back to PostgreSQL; the preview database URL is empty. The build script/config behavior predates this payment branch. The Waffo dependency installed and the failure is not a TypeScript/Next.js diagnostic.

No source workaround skips migrations or injects a production database into previews. A separate isolated preview database/environment or an explicitly agreed build-only preview workflow is needed for a passing cloud preview. Do not copy production database credentials to a preview. This remains an environment/integration gate, not a passing build claim.

## Production database evidence and migration scope

- The specific non-secret production setting `DATABASE_PROVIDER` was read through the project environment API and equals `turso`. Database URL/token values were not decrypted or output; only their existence and target metadata were inspected.
- Latest READY production deployment at inspection: `dpl_7sCFuo4qjPJrBmUTWudMqjpkgx2Y`, commit `71d94d7bee42fd90687004400ee2ad5ea71dc020` on `main`. That commit's `src/config/db/schema.ts` exports `schema.sqlite`.
- This is direct project configuration plus deployed-source evidence, not an inference from `.env.example` or the code default. It is not a production SQL connectivity/migration test.
- Turso is explicitly permitted by the transaction guard; D1/MySQL rejection therefore does not match the observed production provider. The new SQLite/libSQL migration is the matching dialect for this deployment. Production migration has not been run by this task; remote Turso concurrency/migration verification is still outstanding.
- PostgreSQL/MySQL schema declarations are provided for source consistency only; their migrations are not generated/tested. A deployment changing provider needs separate migration review and transactional validation.
