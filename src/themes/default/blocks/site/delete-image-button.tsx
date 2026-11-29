'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

export function DeleteImageButton({ id }: { id: string }) {
  const t = useTranslations('apparel.my_images');
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!window.confirm(t('delete_confirm'))) return;
    setBusy(true);
    try {
      const resp = await fetch('/api/apparel/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const { code } = await resp.json();
      if (code !== 0) throw new Error('delete failed');
      router.refresh();
    } catch {
      toast.error(t('delete_failed'));
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={remove}
      disabled={busy}
      aria-label={t('delete')}
      title={t('delete')}
      className="press border-line text-text-sub hover:text-text rounded-lg border p-2 disabled:opacity-50"
    >
      {busy ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Trash2 strokeWidth={1.5} className="size-4" />
      )}
    </button>
  );
}
