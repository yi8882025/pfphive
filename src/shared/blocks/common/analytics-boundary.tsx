'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  analyticsExcluded,
  internalAnalyticsPath,
} from '@/shared/lib/analytics-policy';

/** All optional analytics providers share the existing internal/QA decision. */
export function AnalyticsBoundary({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    setEnabled(!analyticsExcluded());
  }, [pathname]);
  return enabled && !internalAnalyticsPath(pathname) ? children : null;
}
