import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function runVercelBuild(env = process.env, run = spawnSync) {
  const steps = [];
  // Preview deployments have no database credentials and must not migrate or
  // initialize a shared database. Preserve the existing release sequence elsewhere.
  if (env.VERCEL_ENV !== 'preview') {
    steps.push(['exec', 'drizzle-kit', 'migrate', '--config=src/core/db/config.ts']);
    steps.push([
      'exec', 'tsx', 'scripts/init-rbac.ts',
      ...(env.ADMIN_EMAIL ? [`--admin-email=${env.ADMIN_EMAIL}`] : []),
    ]);
  } else {
    console.log('Preview build: skipping database migration and RBAC initialization.');
  }
  steps.push(['exec', 'next', 'build']);

  for (const args of steps) {
    const result = run('pnpm', args, { stdio: 'inherit', env });
    if (result.error) {
      console.error('Could not start a build step:', result.error.message);
      return 1;
    }
    if (result.status !== 0) return result.status ?? 1;
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runVercelBuild();
}
