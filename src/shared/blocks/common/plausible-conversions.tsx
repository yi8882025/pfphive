'use client';

import { useEffect } from 'react';
import { analyticsExcluded } from '@/shared/lib/analytics-policy';
import { PLAUSIBLE_SIGNUP_COOKIE } from '@/shared/lib/acquisition';
import { reportPendingSignup } from '@/shared/lib/signup-analytics';
import {
  PLAUSIBLE_PURCHASE_COOKIE,
  reportPendingPurchase,
} from '@/shared/lib/purchase-analytics';

/** Independent markers keep Plausible working without GA and avoid competing consumers. */
export function PlausibleConversions() {
  useEffect(() => {
    let inFlight = false;
    const poll = () => {
      const plausible = (window as any).plausible;
      if (typeof plausible !== 'function' || analyticsExcluded()) return;
      const send = (_: unknown, name: unknown, fields: any) => {
        // Do not send transaction IDs, user IDs, email or item arrays to Plausible.
        plausible(name === 'sign_up' ? 'Signup' : 'Purchase', {
          props:
            name === 'sign_up'
              ? { method: fields.method }
              : { value: fields.value, currency: fields.currency },
        });
      };
      reportPendingSignup('plausible', send, PLAUSIBLE_SIGNUP_COOKIE);
      if (!inFlight) {
        inFlight = true;
        void reportPendingPurchase(
          'plausible',
          send,
          PLAUSIBLE_PURCHASE_COOKIE
        ).finally(() => {
          inFlight = false;
        });
      }
    };
    poll();
    const timer = window.setInterval(poll, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return null;
}
