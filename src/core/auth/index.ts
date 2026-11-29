import { betterAuth, BetterAuthOptions } from 'better-auth';

import { envConfigs } from '@/config';
import { getAllConfigs } from '@/shared/models/config';

import { emailRegistrationReady } from '@/shared/lib/email-registration';
import { getAuthOptions } from './config';

// get auth instance in server side
export async function getAuth() {
  // get configs from db and env
  const configs = await getAllConfigs();

  if (process.env.NODE_ENV === 'production' && envConfigs.auth_secret.trim().length < 32) {
    throw new Error('Production AUTH_SECRET must contain at least 32 characters');
  }

  const authOptions = await getAuthOptions({
    ...configs,
    email_auth_enabled: String(emailRegistrationReady(configs)),
  });

  return betterAuth(authOptions as BetterAuthOptions);
}
