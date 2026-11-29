'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Keeps unfinished images moving when the user left the tool page: results
 * are collected by the query route, so poll it here and refresh when done.
 */
export function PendingRefresher({ ids }: { ids: string[] }) {
  const router = useRouter();
  const key = ids.join(',');

  useEffect(() => {
    if (!key) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    // one round at a time: a round can take a while when a result is
    // checked, and overlapping rounds would check (or remake) it twice
    const poll = async () => {
      const states = await Promise.all(
        key.split(',').map((id) =>
          fetch('/api/apparel/query', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
          })
            .then((r) => r.json())
            .then((r) => r?.data?.status)
            .catch(() => undefined)
        )
      );
      if (!stopped && states.some((s) => s === 'success' || s === 'failed')) {
        router.refresh();
      }
      if (!stopped) timer = setTimeout(poll, 4000);
    };
    timer = setTimeout(poll, 4000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [key, router]);

  return null;
}
