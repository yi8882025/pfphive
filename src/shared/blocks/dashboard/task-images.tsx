'use client';

import { useState } from 'react';

export function TaskImages({
  id,
  labels,
}: {
  id: string;
  labels: {
    open: string;
    input: string;
    output: string;
    reference: string;
    unavailable: string;
  };
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="mt-4 border-t pt-4"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="min-h-11 cursor-pointer py-2 font-medium">
        {labels.open}
      </summary>
      {open && (
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          {['input', 'output', 'reference-0', 'reference-1', 'reference-2'].map(
            (kind) => (
              <TaskImage
                key={kind}
                id={id}
                kind={kind}
                label={
                  kind.startsWith('reference')
                    ? `${labels.reference} ${Number(kind.slice(-1)) + 1}`
                    : labels[kind as 'input' | 'output']
                }
                unavailable={labels.unavailable}
              />
            )
          )}
        </div>
      )}
    </details>
  );
}

function TaskImage({
  id,
  kind,
  label,
  unavailable,
}: {
  id: string;
  kind: string;
  label: string;
  unavailable: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed && kind.startsWith('reference')) return null;
  const url = `/api/admin/task-image?id=${encodeURIComponent(id)}&image=${kind}`;
  return (
    <figure className="min-w-0 rounded-lg border p-3">
      <figcaption className="mb-2 text-sm font-medium">{label}</figcaption>
      {failed ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          {unavailable}
        </p>
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded focus-visible:outline-2"
        >
          {/* Authenticated proxy must remain the image source, without an optimizer cache. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={label}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-80 w-full object-contain"
          />
        </a>
      )}
    </figure>
  );
}
