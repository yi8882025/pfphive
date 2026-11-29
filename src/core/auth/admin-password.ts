import { APIError } from 'better-auth/api';

import { getAuthOptions } from './config';
import { hasPermission } from '@/shared/services/rbac';

/** Only used by the fixed administrator password POST endpoint. */
export async function getAdminPasswordAuthOptions(
  configs: Record<string, string>,
) {
  const options = await getAuthOptions(configs);
  return {
    ...options,
    emailAndPassword: {
      ...options.emailAndPassword,
      enabled: true,
      disableSignUp: true,
    },
    databaseHooks: {
      ...options.databaseHooks,
      session: {
        create: {
          ...options.databaseHooks.session.create,
          // Better Auth has already checked the existing credential password.
          // Reject before a session or cookie exists, including valid ordinary users.
          before: async (session: { userId: string }) => {
            if (!(await hasPermission(session.userId, 'admin.access'))) {
              throw new APIError('UNAUTHORIZED', {
                code: 'INVALID_EMAIL_OR_PASSWORD',
                message: 'Invalid email or password',
              });
            }
            return { data: session };
          },
        },
      },
    },
  };
}
