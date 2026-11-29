'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { authClient, signIn } from '@/core/auth/client';
import { Link, useRouter } from '@/core/i18n/navigation';
import { defaultLocale } from '@/config/locale';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import { useAppContext } from '@/shared/contexts/app';

import { SocialProviders } from './social-providers';

export function SignInForm({
  callbackUrl = '/',
  className,
  onSwitchToSignUp,
}: {
  callbackUrl: string;
  className?: string;
  onSwitchToSignUp?: () => void;
}) {
  const t = useTranslations('common.sign');
  const router = useRouter();
  const locale = useLocale();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { configs, setIsShowSignModal, setUser, fetchUserInfo } =
    useAppContext();

  const isEmailAuthEnabled = configs.email_auth_enabled === 'true';

  if (callbackUrl) {
    if (
      locale !== defaultLocale &&
      callbackUrl.startsWith('/') &&
      !callbackUrl.startsWith(`/${locale}`)
    ) {
      callbackUrl = `/${locale}${callbackUrl}`;
    }
  }

  const base = locale !== defaultLocale ? `/${locale}` : '';
  const stripLocalePrefix = (path: string) => {
    if (!path?.startsWith('/')) return '/';
    if (locale === defaultLocale) return path;
    if (path === `/${locale}`) return '/';
    if (path.startsWith(`/${locale}/`))
      return path.slice(locale.length + 1) || '/';
    return path;
  };

  const handleSignIn = async () => {
    if (loading) {
      return;
    }

    if (!email || !password) {
      toast.error('email and password are required');
      return;
    }

    // Set loading immediately to avoid duplicate submits before request hooks fire.
    setLoading(true);

    try {
      await signIn.email(
        {
          email,
          password,
          callbackURL: callbackUrl,
        },
        {
          onRequest: (ctx) => {
            // loading is already set above; keep as no-op for safety
          },
          onResponse: (ctx) => {
            // Do NOT reset loading here; navigation may not have completed yet.
          },
          onSuccess: async () => {
            try {
              const res: any = await authClient.getSession();
              const freshUser = res?.data?.user ?? res?.user ?? null;
              if (freshUser) {
                setUser(freshUser);
                fetchUserInfo();
              }
            } catch {}
            setIsShowSignModal(false);
            setLoading(false);
            router.refresh();
          },
          onError: async (e: any) => {
            const status = e?.error?.status;
            if (status === 403) {
              const normalizedCallbackUrl = stripLocalePrefix(callbackUrl);
              const delivered = await authClient
                .sendVerificationEmail({
                  email,
                  callbackURL: `${base}${normalizedCallbackUrl || '/'}`,
                })
                .then((result) => !result.error)
                .catch(() => false);
              if (!delivered) toast.error(t('verification_delivery_failed'));
              const verifyPath = `/verify-email?${delivered ? 'sent=1&' : ''}email=${encodeURIComponent(
                email
              )}&callbackUrl=${encodeURIComponent(normalizedCallbackUrl)}`;

              // i18n router will prefix locale automatically; do NOT include locale here.
              router.push(verifyPath);
              return;
            }

            toast.error(e?.error?.message || 'sign in failed');
            setLoading(false);
          },
        }
      );
    } catch (e: any) {
      toast.error(e?.message || 'sign in failed');
      setLoading(false);
    }
  };

  return (
    <div className={`w-full md:max-w-md ${className}`}>
      <div className="grid gap-4">
        {isEmailAuthEnabled && (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSignIn();
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="email">{t('email_title')}</Label>
              <Input
                className="bg-card h-12 rounded-xl px-4"
                id="email"
                type="email"
                placeholder={t('email_placeholder')}
                required
                onChange={(e) => {
                  setEmail(e.target.value);
                }}
                value={email}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="password">{t('password_title')}</Label>
              {configs.password_reset_enabled === 'true' && (
                <Link
                  href="/forgot-password"
                  onClick={() => setIsShowSignModal(false)}
                  className="ml-auto inline-block text-sm underline"
                >
                  {t('forgot_password')}
                </Link>
              )}

              <Input
                className="bg-card h-12 rounded-xl px-4"
                id="password"
                type="password"
                placeholder={t('password_placeholder')}
                autoComplete="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {/* <div className="flex items-center gap-2">
            <Checkbox
              id="remember"
              onClick={() => {
                setRememberMe(!rememberMe);
              }}
            />
            <Label htmlFor="remember">{t("remember_me_title")}</Label>
          </div> */}

            <button
              type="submit"
              className="btn btn-ink mt-1 h-12 w-full"
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                t('sign_in_title')
              )}
            </button>
          </form>
        )}

        <SocialProviders
          configs={configs}
          callbackUrl={callbackUrl || '/'}
          loading={loading}
          setLoading={setLoading}
        />
      </div>
      {isEmailAuthEnabled && (
        <div className="border-line mt-6 flex w-full justify-center border-t pt-5">
          <p className="text-text-sub text-center text-sm">
            {t('no_account')}
            {onSwitchToSignUp ? (
              <button
                type="button"
                className="link-u ml-1"
                onClick={onSwitchToSignUp}
              >
                {t('sign_up_title')}
              </button>
            ) : (
              <Link href="/sign-up" className="link-u ml-1">
                <span className="cursor-pointer dark:text-white/70">
                  {t('sign_up_title')}
                </span>
              </Link>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
