'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';

export function CopyUserId({
  id,
  label,
  copied,
}: {
  id: string;
  label: string;
  copied: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="break-all">{id}</span>
      <button
        type="button"
        aria-label={label}
        title={label}
        className="hover:bg-muted shrink-0 rounded-md p-2"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(id);
            setDone(true);
          } catch {
            setDone(false);
          }
        }}
      >
        <Copy className="size-4" />
      </button>
      <span role="status" className="sr-only">
        {done ? copied : ''}
      </span>
    </div>
  );
}
