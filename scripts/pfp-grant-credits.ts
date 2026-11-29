/**
 * Local/admin helper: grant credits to an existing user (e.g. for testing or support).
 *   DATABASE_PROVIDER=sqlite DATABASE_URL=file:./work/pfphive.db \
 *     npx tsx scripts/pfp-grant-credits.ts <email> <credits> [reason]
 */
import { eq } from 'drizzle-orm';

import { db } from '@/core/db';
import { user } from '@/config/db/schema';
import { getRemainingCredits, grantCreditsForUser } from '@/shared/models/credit';

async function main() {
  const [email, n, reason] = process.argv.slice(2);
  const credits = Number(n);
  if (!email || !Number.isInteger(credits) || credits <= 0) throw new Error('usage: pfp-grant-credits.ts <email> <credits> [reason]');
  const [u] = await db().select().from(user).where(eq(user.email, email));
  if (!u) throw new Error('user not found');
  await grantCreditsForUser({ user: u, credits, validDays: 30, description: reason || 'manual grant' });
  console.log(`granted ${credits}; balance now ${await getRemainingCredits(u.id)}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error('error:', (e as Error).message);
    process.exit(1);
  }
);
