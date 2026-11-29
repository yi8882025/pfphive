import 'server-only';

import { inArray } from 'drizzle-orm';

import { config } from '@/config/db/schema';
import { db } from '@/core/db';

export async function readBalanceAlertSettings() {
  const names = [
    'apimart_balance_alert_threshold',
    'apimart_balance_alert_email',
    'resend_api_key',
    'resend_sender_email',
  ];
  const rows = await db()
    .select({ name: config.name, value: config.value })
    .from(config)
    .where(inArray(config.name, names));
  const settings: Record<string, string> = Object.fromEntries(
    rows.map((row: { name: string; value: string | null }) => [
      row.name,
      (row.value || '').trim(),
    ])
  );
  for (const name of names) {
    if (process.env[name.toUpperCase()])
      settings[name] = process.env[name.toUpperCase()]!.trim();
  }
  return settings;
}

function uniqueConstraint(error: unknown): boolean {
  for (let current: any = error; current; current = current.cause) {
    if (
      current.code === '23505' ||
      current.code === 'ER_DUP_ENTRY' ||
      current.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      /UNIQUE constraint failed: config\.name/.test(current.message || '')
    )
      return true;
  }
  return false;
}

// A unique DB key wins exactly once across concurrent requests and instances.
// Claim before sending: failed/ambiguous delivery is not retried that day.
export async function claimBalanceAlertDay(day: string): Promise<boolean> {
  try {
    await db()
      .insert(config)
      .values({ name: `apimart_balance_alert_claim:${day}`, value: 'claimed' });
    return true;
  } catch (error) {
    if (uniqueConstraint(error)) return false;
    throw error;
  }
}
