import { inArray } from 'drizzle-orm';
import { TRIAL_CREDITS } from '@/shared/lib/trial-policy';

import { config } from '@/config/db/schema';
import { db } from '@/core/db';

export const dynamic = 'force-dynamic';

/** Only the two public trial settings; never expose account or provider keys. */
export async function GET() {
  try {
    const rows = await db()
      .select({ name: config.name, value: config.value })
      .from(config)
      .where(
        inArray(config.name, [
          'initial_credits_enabled',
          'initial_credits_amount',
        ])
      );
    const settings = Object.fromEntries(
      rows.map((row: { name: string; value: string | null }) => [
        row.name,
        row.value,
      ])
    );
    const enabled =
      (process.env.INITIAL_CREDITS_ENABLED ??
        settings.initial_credits_enabled) === 'true';
    const credits = enabled ? TRIAL_CREDITS : 0;
    return Response.json(
      { credits },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return Response.json(
      { error: 'Trial settings unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
