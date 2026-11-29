import { passwordResetReady } from '@/shared/lib/password-reset';
import { revalidateTag, unstable_cache, updateTag } from 'next/cache';

import {
  isAdminPermission,
  isReservedInitialRole,
} from '@/shared/lib/initial-role';
import { getRoleByName, getRolePermissions } from '@/shared/services/rbac';
import { db } from '@/core/db';
import { envConfigs } from '@/config';
import { config } from '@/config/db/schema';
import { isCloudflareWorker } from '@/shared/lib/env';
import { isPayPalCheckoutConfigured } from '@/shared/lib/payment-choices';
import { emailRegistrationReady } from '@/shared/lib/email-registration';
import { isStripeCheckoutConfigured } from '@/shared/lib/stripe-config';
import {
  getWaffoCheckoutReadiness,
  validateWaffoSettings,
} from '@/shared/lib/waffo-config';
import {
  getAllSettingNames,
  publicSettingNames,
} from '@/shared/services/settings';

export type Config = typeof config.$inferSelect;
export type NewConfig = typeof config.$inferInsert;
export type UpdateConfig = Partial<Omit<NewConfig, 'name'>>;

export type Configs = Record<string, string>;

export const CACHE_TAG_CONFIGS = 'configs';

// Settings must apply on the very next request (e.g. storage keys saved
// right before a test upload), so expire the cache immediately when we can.
// updateTag only works inside a server action; elsewhere fall back to
// stale-while-revalidate.
function expireConfigsCache() {
  try {
    updateTag(CACHE_TAG_CONFIGS);
  } catch {
    revalidateTag(CACHE_TAG_CONFIGS, 'max');
  }
}

export async function saveConfigs(configs: Record<string, string>) {
  if (configs.initial_role_name) {
    const roleName = configs.initial_role_name.trim();
    if (isReservedInitialRole(roleName)) {
      throw new Error('initial_role_admin_forbidden');
    }
    const role = await getRoleByName(roleName);
    if (
      role &&
      (await getRolePermissions(role.id)).some((p) => isAdminPermission(p.code))
    ) {
      throw new Error('initial_role_admin_forbidden');
    }
  }
  if (Object.keys(configs).some((key) => key.startsWith('waffo_'))) {
    validateWaffoSettings(
      await applySettingEnvironmentOverrides({
        ...(await getConfigs()),
        ...configs,
        // The Waffo provider only accepts a server environment secret.
        waffo_private_key:
          process.env.WAFFO_PRIVATE_KEY || process.env.waffo_private_key || '',
      })
    );
  }
  const database = db();
  const configEntries = Object.entries(configs);

  // D1: use batch() to send all upserts in a single round-trip
  if (envConfigs.database_provider === 'd1') {
    const queries = configEntries.map(([name, configValue]) =>
      database
        .insert(config)
        .values({ name, value: configValue })
        .onConflictDoUpdate({
          target: config.name,
          set: { value: configValue },
        })
        .returning()
    );

    const batchResults =
      queries.length > 0 ? await database.batch(queries) : [];
    expireConfigsCache();
    return batchResults.flat();
  }

  // Other databases: use transaction for atomicity
  const result = await database.transaction(async (tx: any) => {
    const results: any[] = [];

    for (const [name, configValue] of configEntries) {
      const [upsertResult] = await tx
        .insert(config)
        .values({ name, value: configValue })
        .onConflictDoUpdate({
          target: config.name,
          set: { value: configValue },
        })
        .returning();

      results.push(upsertResult);
    }

    return results;
  });

  expireConfigsCache();

  return result;
}

export async function addConfig(newConfig: NewConfig) {
  const [result] = await db().insert(config).values(newConfig).returning();
  revalidateTag(CACHE_TAG_CONFIGS, 'max');

  return result;
}

export const getConfigs = unstable_cache(
  async (): Promise<Configs> => {
    const configs: Record<string, string> = {};

    // D1 is only available inside Cloudflare Workers runtime (not during build)
    if (envConfigs.database_provider === 'd1' && !isCloudflareWorker) {
      return configs;
    }
    if (!envConfigs.database_url && envConfigs.database_provider !== 'd1') {
      return configs;
    }

    const result = await db().select().from(config);
    if (!result) {
      return configs;
    }

    for (const config of result) {
      // pasted keys often carry a stray space or newline, which breaks
      // request signing; no setting relies on surrounding whitespace
      configs[config.name] = (config.value ?? '').trim();
    }

    return configs;
  },
  ['configs'],
  {
    revalidate: 3600,
    tags: [CACHE_TAG_CONFIGS],
  }
);

export async function getAllConfigs(): Promise<Configs> {
  let dbConfigs: Configs = {};

  // only get configs from db in server side
  const hasDb =
    envConfigs.database_url ||
    (envConfigs.database_provider === 'd1' && isCloudflareWorker);
  if (typeof window === 'undefined' && hasDb) {
    try {
      dbConfigs = await getConfigs();
    } catch (e) {
      console.log(`get configs from db failed:`, e);
      dbConfigs = {};
    }
  }

  return {
    ...envConfigs,
    ...(await applySettingEnvironmentOverrides(dbConfigs)),
  };
}

export async function applySettingEnvironmentOverrides(
  configs: Configs
): Promise<Configs> {
  const dbConfigs = { ...configs };
  const settingNames = await getAllSettingNames();
  settingNames.forEach((key) => {
    const upperKey = key.toUpperCase();
    // use env configs if available
    if (process.env[upperKey]) {
      dbConfigs[key] = process.env[upperKey] ?? '';
    } else if (process.env[key]) {
      dbConfigs[key] = process.env[key] ?? '';
    }
  });

  return dbConfigs;
}

export async function getPublicConfigs(): Promise<Configs> {
  let allConfigs = await getAllConfigs();

  const publicConfigs: Record<string, string> = {};

  // get public configs
  for (const key in allConfigs) {
    if (publicSettingNames.includes(key)) {
      publicConfigs[key] = String(allConfigs[key]);
    }
  }

  const readiness = getWaffoCheckoutReadiness(
    {
      ...allConfigs,
      waffo_private_key:
        process.env.WAFFO_PRIVATE_KEY || process.env.waffo_private_key || '',
    },
    process.env.VERCEL_ENV
  );
  const configs = {
    ...publicConfigs,
    password_reset_enabled: String(passwordResetReady(allConfigs)),
    email_auth_enabled: String(emailRegistrationReady(allConfigs)),
    // Derived on the server; never accepted as writable/public source settings.
    paypal_checkout_ready: String(
      isPayPalCheckoutConfigured(allConfigs, process.env.VERCEL_ENV)
    ),
    stripe_checkout_ready: String(
      isStripeCheckoutConfigured(allConfigs, process.env.VERCEL_ENV)
    ),
    waffo_checkout_ready: String(readiness.checkout),
    waffo_subscription_ready: String(readiness.subscription),
  };

  return configs;
}
