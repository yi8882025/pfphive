import { revenuePerCreditUsd } from '@/config/apparel';

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Fixed Beijing time (UTC+8), independent of the server/browser timezone.
export function generationLogWindow(period = '7', now = new Date()) {
  const local = new Date(now.getTime() + BEIJING_OFFSET_MS);
  local.setUTCHours(0, 0, 0, 0);
  if (period !== 'today')
    local.setUTCDate(local.getUTCDate() - (period === '30' ? 29 : 6));
  return new Date(local.getTime() - BEIJING_OFFSET_MS);
}

export function generationLogWindowEnd(now = new Date()) {
  return new Date(generationLogWindow('today', now).getTime() + DAY_MS - 1);
}

export function generationLogDate(value?: string, end = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const start = Date.parse(`${value}T00:00:00+08:00`);
  if (
    !Number.isFinite(start) ||
    new Date(start + BEIJING_OFFSET_MS).toISOString().slice(0, 10) !== value
  )
    return undefined;
  return new Date(start + (end ? DAY_MS - 1 : 0));
}

export function generationLogTime(value: Date | string) {
  return (
    new Date(new Date(value).getTime() + BEIJING_OFFSET_MS)
      .toISOString()
      .slice(0, 19)
      .replace('T', ' ') + ' UTC+8'
  );
}

export function generationLogMargin(
  netCredits: number | null,
  costMicros: number | null
) {
  if (netCredits === null || costMicros === null) return null;
  return netCredits * revenuePerCreditUsd - costMicros / 1_000_000;
}
