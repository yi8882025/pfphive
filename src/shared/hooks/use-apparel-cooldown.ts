'use client';

import { useCallback, useEffect, useState } from 'react';

type Cooldown = { until: number; limit: number; windowMinutes: number };

export function useApparelCooldown() {
  const [cooldown, setCooldown] = useState<Cooldown | null>(null);
  const [seconds, setSeconds] = useState(0);
  const capture = useCallback((error: unknown) => {
    const value = error as { message?: string; data?: Record<string, unknown> };
    const data = value?.data;
    if (
      value?.message !== 'rate_limited' ||
      !data ||
      !Number.isFinite(data.retryAfterSeconds) ||
      !Number.isFinite(data.limit) ||
      !Number.isFinite(data.windowMinutes) ||
      Number(data.retryAfterSeconds) <= 0
    ) {
      setCooldown(null);
      setSeconds(0);
      return;
    }
    const wait = Math.ceil(Number(data.retryAfterSeconds));
    setCooldown({
      until: Date.now() + wait * 1000,
      limit: Number(data.limit),
      windowMinutes: Number(data.windowMinutes),
    });
    setSeconds(wait);
  }, []);

  useEffect(() => {
    if (!cooldown) return;
    const update = () => {
      const left = Math.max(0, Math.ceil((cooldown.until - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) clearInterval(timer);
    };
    const timer = setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [cooldown]);

  return { cooldown, seconds, capture };
}
