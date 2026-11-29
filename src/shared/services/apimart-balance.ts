import 'server-only';

import { eq } from 'drizzle-orm';

import { config } from '@/config/db/schema';
import { db } from '@/core/db';

import {
  APIMART_BASE_URL,
  CNY_PER_USD,
  processingModes,
} from '@/config/apparel';

export const balanceEstimates = {
  basic: processingModes.basic.apiCostUsd,
  standard: processingModes.standard.apiCostUsd,
};

export type BalanceError =
  | 'missing_key'
  | 'authentication'
  | 'rate_limit'
  | 'provider'
  | 'invalid_response'
  | 'network'
  | 'settings';

export class BalanceRequestError extends Error {
  constructor(
    public code: BalanceError,
    public httpStatus?: number
  ) {
    super(code);
  }
}

function amount(value: unknown): number {
  if (
    (typeof value !== 'number' && typeof value !== 'string') ||
    (typeof value === 'string' && !value.trim())
  )
    throw new BalanceRequestError('invalid_response');
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0)
    throw new BalanceRequestError('invalid_response');
  return parsed;
}

// Return only validated scalar balances. Never forward provider bodies/errors:
// either could contain credentials or other private account details.
export async function requestApimartBalance(key: string) {
  if (!key.trim()) throw new BalanceRequestError('missing_key');
  let response: Response;
  try {
    response = await fetch(`${APIMART_BASE_URL}/user/balance`, {
      headers: { Authorization: `Bearer ${key.trim()}` },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new BalanceRequestError('network');
  }
  if (!response.ok) {
    throw new BalanceRequestError(
      response.status === 401 || response.status === 403
        ? 'authentication'
        : response.status === 429
          ? 'rate_limit'
          : 'provider',
      response.status
    );
  }
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== 'object')
    throw new BalanceRequestError('invalid_response');
  if (data.success === false) throw new BalanceRequestError('provider');
  if (data.success !== true) throw new BalanceRequestError('invalid_response');
  const usd = amount(data.remain_balance);
  return {
    usd,
    cnyApprox: usd * CNY_PER_USD,
    credits: amount(data.remain_credits),
    usedUsd: amount(data.used_balance),
    estimates: {
      basic: Math.floor(usd / balanceEstimates.basic),
      standard: Math.floor(usd / balanceEstimates.standard),
    },
    costs: balanceEstimates,
    checkedAt: new Date().toISOString(),
  };
}

export type ApimartBalance = Awaited<ReturnType<typeof requestApimartBalance>>;

// Match image generation, bypassing the settings cache on every request.
export async function readApimartApiKey() {
  if (process.env.APIMART_API_KEY) return process.env.APIMART_API_KEY;
  const [setting] = await db()
    .select({ value: config.value })
    .from(config)
    .where(eq(config.name, 'apimart_api_key'))
    .limit(1);
  return setting?.value || '';
}
