'use client';

import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { safeAuthReturn } from '@/shared/lib/auth-return';

export default function AuthCallbackPage() {
  useEffect(() => {
    // Small delay to ensure the session cookie is fully written
    const timer = setTimeout(() => {
      // Use localStorage event to notify the main page (works even when COOP blocks window.opener)
      try {
        localStorage.setItem('auth-callback-success', Date.now().toString());
        localStorage.removeItem('auth-callback-success');
      } catch {
        /* Storage restrictions must not strand a completed sign-in. */
      }
      try {
        window.opener?.postMessage(
          { type: 'gmt-auth-success' },
          window.location.origin
        );
      } catch {}
      window.close();

      // Fallback: if window.close() doesn't work (e.g. not opened as popup)
      setTimeout(() => {
        const returnTo = new URLSearchParams(window.location.search).get(
          'returnTo'
        );
        window.location.href = safeAuthReturn(returnTo);
      }, 500);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      <Loader2 className="text-primary h-8 w-8 animate-spin" />
      <p className="text-muted-foreground text-sm">Signing you in...</p>
    </div>
  );
}
