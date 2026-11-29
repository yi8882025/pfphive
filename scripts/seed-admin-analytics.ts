import { envConfigs } from '@/config';
import * as schema from '@/config/db/schema.sqlite';
import { db } from '@/core/db';
import { seedAnalytics } from '../tests/fixtures/admin-analytics';

async function main() {
  if (
    envConfigs.database_provider !== 'sqlite' ||
    !envConfigs.database_url.startsWith('file:/private/tmp/')
  )
    throw new Error(
      'Fixtures require an explicitly configured local /private/tmp SQLite database'
    );
  await seedAnalytics(db(), schema);
  console.log(
    'Inserted 12 text-only fixture users. Google 30-day cohort: 5 → 4 → 3 → 2 → 1. Run once on an empty local database.'
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
