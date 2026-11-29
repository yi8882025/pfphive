'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import type { ApparelExample } from '@/config/apparel-examples';
import { Button } from '@/shared/components/ui/button';
import { FillImage } from './fill-image';
import { useExampleText } from './example-pair';

const ExampleViewer = dynamic(() =>
  import('./example-viewer').then((m) => m.ExampleViewer)
);
const regions = ['50% 15%', '50% 38%', '52% 50%'];
function DetailCard({
  example,
  label,
  openLabel,
  onOpen,
  index,
}: {
  example: ApparelExample;
  label: string;
  openLabel: string;
  onOpen: () => void;
  index: number;
}) {
  const text = useExampleText(example);
  return (
    <figure
      className="min-w-0 rounded-2xl border border-line bg-card p-3 md:p-4"
      data-detail-card={example.id}
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-card">
        <FillImage
          src={example.after!}
          alt={text.afterAlt}
          sizes="(min-width: 768px) 28vw, 90vw"
          className="object-contain"
          style={{ transform: 'scale(2)', transformOrigin: regions[index] }}
        />
      </div>
      <figcaption className="mt-4">
        <p className="eyebrow text-text">{label}</p>
        <p className="mt-2 text-sm text-text-sub">{text.garment}</p>
        <Button
          type="button"
          variant="outline"
          onClick={onOpen}
          className="btn btn-quiet mt-4 min-h-12 w-full whitespace-nowrap px-3"
          aria-label={`${openLabel}: ${label}`}
        >
          <Maximize2 aria-hidden className="size-4 shrink-0" />
          {openLabel}
        </Button>
      </figcaption>
    </figure>
  );
}
export function DetailEvidence({
  examples,
  labels,
  openLabel,
}: {
  examples: ApparelExample[];
  labels: string[];
  openLabel: string;
}) {
  const [index, setIndex] = useState<number | null>(null);
  return (
    <div data-detail-evidence>
      <div className="mt-8 grid min-w-0 gap-5 md:grid-cols-3">
        {examples.map((example, i) => (
          <DetailCard
            key={example.id}
            example={example}
            index={i}
            label={labels[i]}
            openLabel={openLabel}
            onOpen={() => setIndex(i)}
          />
        ))}
      </div>
      {index !== null && (
        <ExampleViewer
          examples={examples}
          index={index}
          onIndex={setIndex}
          onClose={() => setIndex(null)}
          initialZoom
          initialOrigin={regions[index]}
        />
      )}
    </div>
  );
}
