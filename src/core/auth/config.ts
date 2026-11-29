import {
  issuePollCookie,
  pollCookie,
  pollLifetime,
  pollPath,
} from '@/shared/lib/verification-poll';
import {localMailEnabled,saveLocalMail} from '@/shared/lib/local-mail';
import {
  recordEvent,
  linkVisitor,
  checkSignupRisk,
} from '@/shared/services/user-events';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import {
  passwordResetReady,
  resetRequestPaths,
} from '@/shared/lib/password-reset';
import { ResetPasswordEmail } from '@/shared/blocks/email/reset-password';
import { loadMessages } from '@/core/i18n/request';
import { oneTap } from 'better-auth/plugins';
import { getLocale } from 'next-intl/server';

import { db } from '@/core/db';
import { TRIAL_POLICY } from '@/shared/lib/trial-policy';
import { envConfigs } from '@/config';
import * as schema from '@/config/db/schema';
import { isCloudflareWorker } from '@/shared/lib/env';
import { VerifyEmail } from '@/shared/blocks/email/verify-email';
import { VERIFY_EMAIL } from '@/shared/pfp/account-copy';
import {
  getCookieFromCtx,
  getHeaderValue,
  guessLocaleFromAcceptLanguage,
} from '@/shared/lib/cookie';
import { getUuid } from '@/shared/lib/hash';
import {
  getSignupMethod,
  SIGNUP_COOKIE,
  PLAUSIBLE_SIGNUP_COOKIE,
  normalizeAcquisitionSource,
} from '@/shared/lib/acquisition';
import { getClientIp } from '@/shared/lib/ip';
import { grantCreditsForNewUser } from '@/shared/models/credit';
import { getEmailService } from '@/shared/services/email';
import { grantRoleForNewUser } from '@/shared/services/rbac';

// Best-effort dedupe to prevent sending verification emails too frequently.
// This is especially helpful in dev/hot reload, transient network conditions,
// and to add a server-side throttle beyond any client-side cooldown.
const recentVerificationEmailSentAt = new Map<string, number>();
const VERIFICATION_EMAIL_MIN_INTERVAL_MS = 60_000;

// Static auth options - NO database connection
// This ensures zero database calls during build time
const authOptions = {
  appName: envConfigs.app_name,
  baseURL: envConfigs.auth_url,
  secret: envConfigs.auth_secret,
  trustedOrigins: envConfigs.app_url ? [envConfigs.app_url] : [],
  user: {
    // Allow persisting custom columns on user table.
    // Without this, better-auth may ignore extra properties during create/update.
    additionalFields: {
      trialPolicy: { type: 'string', input: false, required: false },
      utmSource: {
        type: 'string',
        // Not user-editable input; we set it internally.
        input: false,
        required: false,
        defaultValue: '',
      },
      ip: {
        type: 'string',
        input: false,
        required: false,
        defaultValue: '',
      },
      locale: {
        type: 'string',
        input: false,
        required: false,
        defaultValue: '',
      },
    },
  },
  advanced: {
    database: {
      generateId: () => getUuid(),
    },
  },
  emailAndPassword: {
    enabled: true,
  },
  logger: {
    verboseLogging: false,
    // Disable all logs during build and production
    disabled: true,
  },
};

// get auth options with configs
export async function getAuthOptions(configs: Record<string, string>) {
  const pendingVerification = new WeakMap<Request, string>();
  const emailVerificationEnabled =
    configs.email_verification_enabled === 'true' && (!!configs.resend_api_key || localMailEnabled());

  return {
    ...authOptions,
    // Add database connection only when actually needed (runtime)
    // D1 is only available inside Cloudflare Workers runtime (not during build)
    database:
      envConfigs.database_url ||
      (envConfigs.database_provider === 'd1' && isCloudflareWorker)
        ? drizzleAdapter(db(), {
            provider: getDatabaseProvider(envConfigs.database_provider),
            schema: schema,
          })
        : null,
    // better-auth 1.3.9 keys this limiter by IP + endpoint, never cookies.
    // Explicitly enable it in development too, so local verification matches production.
    rateLimit: {
      enabled: true,
      window: 10,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 5 },
        '/send-verification-email': { window: 60, max: 3 },
        '/request-password-reset': { window: 60, max: 3 },
        '/forget-password': { window: 60, max: 3 },
        '/reset-password': { window: 60, max: 5 },
      },
    },
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        if (
          emailVerificationEnabled &&
          ctx.request &&
          envConfigs.auth_secret &&
          (ctx.path === '/sign-up/email' || ctx.path === '/send-verification-email') &&
          typeof ctx.body?.email === 'string' &&
          !(ctx.context.returned instanceof APIError)
        ) {
          // Unknown and already-verified addresses get indistinguishable cookies.
          ctx.setCookie(
            pollCookie,
            issuePollCookie(envConfigs.auth_secret, ctx.body.email, pendingVerification.get(ctx.request)),
            {
              httpOnly: true,
              sameSite: 'lax',
              secure: envConfigs.app_url.startsWith('https://'),
              path: pollPath,
              maxAge: pollLifetime,
            }
          );
        }
        // 1.3.9 otherwise returns a message only for unknown addresses.
        if (
          resetRequestPaths.includes(ctx.path) &&
          !(ctx.context.returned instanceof APIError)
        )
          return ctx.json({ status: true });
      }),
    },
    databaseHooks: {
      session: {
        create: {
          after: async (session: any, ctx: any) => {
            const method = getSignupMethod(
              ctx?.path || '',
              ctx?.params?.id ||
                ctx?.body?.provider ||
                ctx?.path?.split('/').at(-1)
            );
            await recordEvent({
              kind: 'login',
              userId: session.userId,
              detail: { method },
            });
          },
        },
      },
      account: {
        create: {
          before: async (account: any, ctx: any) => {
            if (account.providerId === 'credential') {
              // Reset may update an existing password, never create one for OAuth-only users.
              if (ctx?.path === '/reset-password')
                throw new APIError('BAD_REQUEST', { message: 'Invalid token' });
              return { data: account };
            }
            // These hooks run AFTER third-party identity/email validation, and BEFORE
            // better-auth links the account or creates the new login session.
            // Missing context must fail closed, never leave the attacker's password.
            if (!ctx?.context?.internalAdapter) {
              throw new APIError('BAD_REQUEST', {
                message: 'Third-party linking context missing',
              });
            }
            const adapter = ctx.context.internalAdapter;
            const user = await adapter.findUserById(account.userId);
            if (user && !user.emailVerified) {
              const accounts = await adapter.findAccounts(user.id);
              const passwords = accounts.filter(
                (a: any) => a.providerId === 'credential'
              );
              if (passwords.length) {
                // Delete first: if a later operation fails, the old password stays
                // disabled. A retry can safely finish third-party registration.
                for (const password of passwords)
                  await adapter.deleteAccount(password.id);
              }
              // Also revoke on retries after a partial cleanup: the credential
              // may already be gone when a prior session deletion failed.
              await adapter.deleteSessions(user.id);
              // Existing-user linking has already required the provider's verified
              // matching email. Keep retries recoverable even if a previous
              // cleanup deleted the password. Do not promote a newly created
              // third-party user whose provider returned emailVerified: false.
              if (ctx.authCreatedUserId !== user.id) {
                ctx.socialEmailVerifiedUserId = user.id;
              }
            }
            return { data: account };
          },
          after: async (account: any, ctx: any) => {
            if (
              account.providerId === 'credential' ||
              ctx?.socialEmailVerifiedUserId !== account.userId
            )
              return;
            const adapter = ctx.context.internalAdapter;
            const user = await adapter.findUserById(account.userId);
            if (user && !user.emailVerified) {
              // Use the internal adapter so the existing user.update.after hook
              // grants the trial, protected by the unique trial-<userId> key.
              await adapter.updateUser(user.id, { emailVerified: true }, ctx);
            }
          },
        },
      },
      user: {
        create: {
          before: async (user: any, ctx: any) => {
            user.trialPolicy = 'anime-v1';
            try {
              // Only set on first creation; never overwrite later.
              if (!user?.utmSource) {
                const raw = getCookieFromCtx(ctx, 'utm_source');
                if (raw && typeof raw === 'string') {
                  // Keep it small & safe.
                  const decoded = decodeURIComponent(raw).trim();
                  const sanitized = decoded
                    .replace(/[^\w\-.:]/g, '') // allow a-zA-Z0-9_ - . :
                    .slice(0, 100);

                  if (sanitized) {
                    user.utmSource = normalizeAcquisitionSource(sanitized);
                  }
                }
              }
            } catch {
              // Source capture must not depend on request locale/IP enrichment.
            }
            try {
              const ip = await getClientIp();
              if (ip) {
                user.ip = ip;
              }

              // Prefer NEXT_LOCALE cookie (next-intl). Fallback to accept-language.
              const localeFromCookie = getCookieFromCtx(ctx, 'NEXT_LOCALE');

              const localeFromHeader = guessLocaleFromAcceptLanguage(
                getHeaderValue(ctx, 'accept-language')
              );

              const locale =
                (localeFromCookie || localeFromHeader || (await getLocale())) ??
                '';

              if (locale && typeof locale === 'string') {
                user.locale = locale.slice(0, 20);
              }
            } catch {
              // best-effort only
            }
            return { data: user };
          },
          after: async (user: any, ctx: any) => {
            if (ctx && user?.id) ctx.authCreatedUserId = user.id;
            await linkVisitor(getCookieFromCtx(ctx, 'gmt_vid'), user.id);
            await recordEvent({
              id: `signup:${user.id}`,
              kind: 'signup',
              userId: user.id,
              detail: {
                method: getSignupMethod(
                  ctx?.path || '',
                  ctx?.params?.id ||
                    ctx?.body?.provider ||
                    ctx?.path?.split('/').at(-1)
                ),
              },
            });
            if (user.emailVerified)
              await recordEvent({
                id: `verified:${user.id}`,
                kind: 'email_verified',
                userId: user.id,
              });
            await checkSignupRisk(user.id, user.ip || '');
            // Stop using the anonymous ID after account creation.
            try {
              ctx?.setCookie?.('gmt_vid', '', {
                path: '/',
                maxAge: 0,
                sameSite: 'lax',
                secure: true,
              });
            } catch {}
            // Only user creation writes this marker; returning logins never do.
            // No user identity is exposed to analytics. Failures must not break signup.
            try {
              if (
                user.id &&
                ctx?.setCookie &&
                (configs.google_analytics_id ||
                  (configs.plausible_domain && configs.plausible_src))
              ) {
                const method = getSignupMethod(ctx.path || '', ctx.params?.id);
                const marker = `${getUuid()}:${method}`;
                const markers = [
                  ...(configs.google_analytics_id ? [SIGNUP_COOKIE] : []),
                  ...(configs.plausible_domain && configs.plausible_src
                    ? [PLAUSIBLE_SIGNUP_COOKIE]
                    : []),
                ];
                for (const name of markers) {
                  ctx.setCookie(name, marker, {
                    path: '/',
                    httpOnly: false,
                    sameSite: 'lax',
                    secure: envConfigs.app_url.startsWith('https://'),
                    maxAge: 86400,
                  });
                }
              }
            } catch {
              // best-effort analytics
            }
            try {
              if (!user.id) {
                throw new Error('user id is required');
              }

              // trial credits: only granted here when the email is already
              // verified (e.g. third-party sign-in); otherwise on verification
              await grantCreditsForNewUser(user);

              // grant role for new user
              await grantRoleForNewUser(user);
            } catch (e) {
              console.log('grant credits or role for new user failed', e);
            }
          },
        },
        update: {
          after: async (user: any, ctx: any) => {
            // email just verified: grant the trial credits (idempotent)
            try {
              if (user?.id && user.emailVerified) {
                if (
                  ctx?.path === '/verify-email' ||
                  ctx?.socialEmailVerifiedUserId === user.id
                )
                  await recordEvent({
                    id: `verified:${user.id}`,
                    kind: 'email_verified',
                    userId: user.id,
                  });
                await grantCreditsForNewUser(user);
              }
            } catch (e) {
              console.log('grant trial credits after verification failed', e);
            }
          },
        },
      },
    },
    emailAndPassword: {
      // Email auth must be explicitly enabled; missing config must not expose an unusable signup path.
      enabled: configs.email_auth_enabled === 'true',
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
      ...(passwordResetReady(configs)
        ? {
            sendResetPassword: async ({
              user,
              url,
            }: {
              user: any;
              url: string;
              token: string;
            }) => {
              try {
                const accounts = await db()
                  .select()
                  .from(schema.account)
                  .where(eq(schema.account.userId, user.id));
                const hasPassword = accounts.some(
                  (a: any) => a.providerId === 'credential' && a.password
                );
                const locale = ['en', 'pt', 'zh', 'zh-TW', 'ja', 'ko'].includes(
                  user.locale
                )
                  ? user.locale
                  : 'en';
                const destination = hasPassword
                  ? url
                  : `${envConfigs.app_url}/${locale === 'en' ? '' : locale + '/'}sign-in`;
                if (localMailEnabled()) {
                  await saveLocalMail(user.email, destination, 'reset');
                  return;
                }
                const messages = await loadMessages('common', locale);
                const copy = messages.password_reset;
                const delivery = await (
                  await getEmailService(configs)
                ).sendEmail({
                  to: user.email,
                  subject: `${copy.title} - ${envConfigs.app_name}`,
                  react: ResetPasswordEmail({
                    appName: envConfigs.app_name,
                    copy,
                    url: destination,
                    hasPassword,
                  }),
                });
                if (!delivery.success)
                  console.error('Password reset delivery failed');
              } catch {
                // Delivery failures must not disclose whether an address exists.
                console.error('Password reset delivery failed');
              }
            },
          }
        : {}),
      requireEmailVerification: emailVerificationEnabled,
      // Avoid creating a session immediately after sign up when verification is required.
      autoSignIn: emailVerificationEnabled ? false : true,
    },
    ...(emailVerificationEnabled
      ? {
          emailVerification: {
            // Better Auth sends on verified-password signup, even with sendOnSignUp false.
            sendOnSignUp: false,
            sendOnSignIn: false,
            // After user clicks the verification link, create session automatically.
            autoSignInAfterVerification: true,
            // 24 hours
            expiresIn: 60 * 60 * 24,
            sendVerificationEmail: async (
              { user, url }: { user: any; url: string; token: string },
              request: Request
            ) => {
              if (request && user.emailVerified === false) {
                pendingVerification.set(request, user.id);
              }
              if (localMailEnabled()) { await saveLocalMail(user.email,url); return; }
              const key = String(user?.email || '').toLowerCase();
              const now = Date.now();
              try {
                const last = recentVerificationEmailSentAt.get(key) || 0;
                if (key && now - last < VERIFICATION_EMAIL_MIN_INTERVAL_MS) {
                  return;
                }
                if (key) {
                  recentVerificationEmailSentAt.set(key, now);
                }

                const emailService = await getEmailService(configs as any);
                const logoUrl = envConfigs.app_logo?.startsWith('http')
                  ? envConfigs.app_logo
                  : `${envConfigs.app_url}${envConfigs.app_logo?.startsWith('/') ? '' : '/'}${envConfigs.app_logo || ''}`;
                const vcopy = VERIFY_EMAIL[String(user?.locale || '')] || VERIFY_EMAIL.en;
                const delivery = await emailService.sendEmail({
                  to: user.email,
                  subject: `${vcopy.subject} - ${envConfigs.app_name}`,
                  react: VerifyEmail({
                    appName: envConfigs.app_name,
                    logoUrl,
                    url,
                    copy: vcopy,
                  }),
                });
                if (!delivery.success) throw new Error('delivery_failed');
              } catch {
                if (recentVerificationEmailSentAt.get(key) === now)
                  recentVerificationEmailSentAt.delete(key);
                throw new APIError('SERVICE_UNAVAILABLE', {
                  code: 'VERIFICATION_DELIVERY_FAILED',
                  message:
                    'Verification email could not be sent. Please retry.',
                });
              }
            },
          },
        }
      : {}),
    socialProviders: await getSocialProviders(configs),
    plugins:
      configs.google_client_id && configs.google_one_tap_enabled === 'true'
        ? [oneTap()]
        : [],
  };
}

// get social providers with configs
export async function getSocialProviders(configs: Record<string, string>) {
  const providers: any = {};

  // google auth
  if (
    configs.google_auth_enabled === 'true' &&
    configs.google_client_id &&
    configs.google_client_secret
  ) {
    providers.google = {
      clientId: configs.google_client_id,
      clientSecret: configs.google_client_secret,
    };
  }

  // github auth
  if (
    configs.github_auth_enabled === 'true' &&
    configs.github_client_id &&
    configs.github_client_secret
  ) {
    providers.github = {
      clientId: configs.github_client_id,
      clientSecret: configs.github_client_secret,
    };
  }

  return providers;
}

// convert database provider to better-auth database provider
export function getDatabaseProvider(
  provider: string
): 'sqlite' | 'pg' | 'mysql' {
  switch (provider) {
    case 'sqlite':
      return 'sqlite';
    case 'turso':
      return 'sqlite';
    case 'd1':
      return 'sqlite';
    case 'postgresql':
      return 'pg';
    case 'mysql':
      return 'mysql';
    default:
      throw new Error(
        `Unsupported database provider for auth: ${envConfigs.database_provider}`
      );
  }
}
