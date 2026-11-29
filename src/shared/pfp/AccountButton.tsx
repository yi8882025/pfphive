'use client';

import { useEffect, useState } from 'react';

import { useSession } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';

/** Header account slot: "Sign in" for guests, credit balance + account link when signed in. */
export function AccountButton({ signInLabel }: { signInLabel: string }) {
  const { data: session, isPending } = useSession();
  const [credits, setCredits] = useState<number | null>(null);
  const signedIn = !!session?.user;

  useEffect(() => {
    if (!signedIn) return;
    fetch('/api/pfp/gen/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => j.code === 0 && setCredits(j.data.credits ?? 0))
      .catch(() => {});
  }, [signedIn]);

  if (isPending || !signedIn)
    return (
      <Link href="/sign-in" className="ph-btn sm pri" aria-busy={isPending}>
        {signInLabel}
      </Link>
    );

  const name = session.user.name || session.user.email || 'Account';
  return (
    <Link href="/settings/credits" className="ph-btn sm ph-acct" title={`${name} · credits and billing`}>
      <span className="ph-acav" aria-hidden="true">
        {name.slice(0, 1).toUpperCase()}
      </span>
      {credits === null ? 'Account' : `${credits} credit${credits === 1 ? '' : 's'}`}
    </Link>
  );
}
