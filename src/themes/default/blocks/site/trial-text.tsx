'use client';

import { useEffect, useState } from 'react';

// Share one request across trial labels mounted together, refresh on page reload.
let request: Promise<number | null> | undefined;
export function useTrialCredits(enabled = true) {
  const [credits, setCredits] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    request ??= fetch('/api/trial-credits', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Trial settings unavailable');
        const data = await response.json();
        return Number.isInteger(data.credits) && data.credits >= 0
          ? data.credits
          : null;
      })
      .catch(() => {
        request = undefined;
        return null;
      });
    let active = true;
    request.then((amount) => {
      if (active) setCredits(amount);
    });
    return () => {
      active = false;
    };
  }, [enabled]);
  return credits;
}

/** Runtime copy keeps ISR pages cached while settings take effect on refresh. */
export function TrialText({
  text,
  fallback = '',
}: {
  text: string;
  fallback?: string;
}) {
  const hasTrial = text.includes('{trial}');
  const credits = useTrialCredits(hasTrial);
  if (!hasTrial) return text;
  if (credits === null) return fallback;
  if (credits === 0) return null;
  return (
    <span data-trial-credits={credits}>
      {text.replaceAll('{trial}', String(credits))}
    </span>
  );
}
