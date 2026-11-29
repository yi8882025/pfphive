import type { ApparelExample } from '@/config/apparel-examples';

import { useExampleText } from './example-pair';
import { FillImage } from './fill-image';

/** A tool result visible before a seller uploads a photo. */
export function ExampleResult({ example }: { example: ApparelExample }) {
  const text = useExampleText(example);
  return (
    <figure className="min-w-0" data-example-result={example.id}>
      <div className="border-line bg-card relative aspect-square overflow-hidden rounded-xl border">
        <FillImage
          src={example.after!}
          alt={text.afterAlt}
          sizes="(min-width: 768px) 15vw, 28vw"
          className="object-contain"
        />
      </div>
      <figcaption className="text-text-sub mt-2 text-xs">
        <span className="block">{text.garment}</span>
        {text.mode && <span className="mt-1 block">{text.mode}</span>}
        {text.note && <span className="mt-1 block">{text.note}</span>}
        {text.attempt && <span className="mt-1 block">{text.attempt}</span>}
      </figcaption>
    </figure>
  );
}
