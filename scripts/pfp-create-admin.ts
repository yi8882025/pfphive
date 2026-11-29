/**
 * Creates (or resets the password of) a local email/password admin login for
 * PFPHive development, without opening public sign-up.
 *
 * Usage (credentials are read from a JSON file, never passed on the command line):
 *   DATABASE_PROVIDER=sqlite DATABASE_URL=file:./work/pfphive.db \
 *     npx tsx scripts/pfp-create-admin.ts work/admin-account.json
 * then: npx tsx scripts/init-rbac.ts --admin-email=<email>
 */
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';

import { db } from '@/core/db';
import { account, user } from '@/config/db/schema.sqlite';

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('pass the path of a JSON file with {email, password}');
  const { email, password, name = 'PFPHive Admin' } = JSON.parse(readFileSync(file, 'utf8'));
  if (!email || !password || password.length < 12) throw new Error('email and a password of 12+ chars are required');

  const hash = await hashPassword(password);
  const existing = await db().select().from(user).where(eq(user.email, email));
  let userId: string;
  if (existing.length) {
    userId = existing[0].id;
  } else {
    userId = randomUUID();
    await db().insert(user).values({ id: userId, name, email, emailVerified: true });
  }
  const creds = await db().select().from(account).where(eq(account.userId, userId));
  const cred = creds.find((a: { providerId: string }) => a.providerId === 'credential');
  if (cred) {
    await db().update(account).set({ password: hash }).where(eq(account.id, cred.id));
  } else {
    await db().insert(account).values({ id: randomUUID(), accountId: userId, providerId: 'credential', userId, password: hash });
  }
  console.log(`admin login ready for ${email}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
