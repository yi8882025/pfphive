'use client';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { authClient } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
export function PasswordReset({
  reset = false,
  token = '',
  enabled,
}: {
  reset?: boolean;
  token?: string;
  enabled: boolean;
}) {
  const t = useTranslations('common.password_reset');
  const locale = useLocale();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  return (
    <Card className="mx-auto w-full md:max-w-md">
      <CardHeader>
        <CardTitle>
          <h1>{t(reset ? 'reset' : 'title')}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!enabled ? (
          <p>{t('unavailable')}</p>
        ) : reset && !token ? (
          <p role="alert">{t('invalid')}</p>
        ) : done ? (
          <p role="status">{t(reset ? 'success' : 'sent')}</p>
        ) : (
          <form
            className="grid gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setError(false);
              try {
                const result = reset
                  ? await authClient.resetPassword({
                      newPassword: value,
                      token,
                    })
                  : await authClient.requestPasswordReset({
                      email: value,
                      redirectTo: `${window.location.origin}${locale === 'en' ? '' : '/' + locale}/reset-password`,
                    });
                if (result.error) setError(true);
                else setDone(true);
              } catch {
                setError(true);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Label htmlFor="reset-value">
              {t(reset ? 'password' : 'email')}
            </Label>
            <Input
              className="min-h-11"
              id="reset-value"
              type={reset ? 'password' : 'email'}
              autoComplete={reset ? 'new-password' : 'email'}
              required
              minLength={reset ? 8 : undefined}
              maxLength={reset ? 128 : 254}
              value={value}
              disabled={busy}
              onChange={(e) => setValue(e.target.value)}
            />
            {error && <p role="alert">{t(reset ? 'invalid' : 'retry')}</p>}
            <Button className="min-h-11" disabled={busy || (reset && !token)}>
              {t(reset ? 'reset' : 'send')}
            </Button>
          </form>
        )}
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {enabled && reset && !done && (
            <Link href="/forgot-password" className="inline-block py-2 underline">
              {t('send')}
            </Link>
          )}
          <Link href="/sign-in" className="inline-block py-2 underline">
            {t('sign_in')}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
