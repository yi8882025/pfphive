'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

import { signIn } from '@/core/auth/client';
import { safeAuthReturn } from '@/shared/lib/auth-return';
import { useTranslations } from 'next-intl';
import { Button } from '@/shared/components/ui/button';

function AuthPopupContent() {
  const searchParams = useSearchParams();
  const provider = searchParams.get('provider') || '';
  const triggered = useRef(false);
  const [failed, setFailed] = useState(false);
  const t = useTranslations('common.sign');

  useEffect(() => {
    if (triggered.current) return;
    triggered.current = true;
    if (!['google', 'github'].includes(provider)) {
      setFailed(true);
      return;
    }

    void signIn
      .social(
        {
          provider,
          callbackURL: `/auth-callback?returnTo=${encodeURIComponent(safeAuthReturn(searchParams.get('returnTo')))}`,
        },
        { onError: () => setFailed(true) }
      )
      .catch(() => setFailed(true));
  }, [provider]);

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      {failed ? (
        <>
          <p role="alert">{t('sign_in_failed')}</p>
          <Button asChild variant="outline">
            <a href={safeAuthReturn(searchParams.get('returnTo'))}>
              {t('cancel_title')}
            </a>
          </Button>
        </>
      ) : (
        <>
          <Loader2 className="text-primary h-8 w-8 animate-spin" />
          <p className="text-muted-foreground text-sm">
            Redirecting to {provider}...
          </p>
        </>
      )}
    </div>
  );
}

export default function AuthPopupPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center gap-4">
          <Loader2 className="text-primary h-8 w-8 animate-spin" />
        </div>
      }
    >
      <AuthPopupContent />
    </Suspense>
  );
}
