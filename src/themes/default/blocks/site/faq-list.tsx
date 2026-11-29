import { Plus } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

export interface FaqItem {
  question: string;
  answer: string;
  link?: { url: string; label: string };
}

/** FAQ rendered server-side with native disclosure elements */
export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="border-text border-t">
      {items.map((item) => (
        <details key={item.question} className="group border-line border-b">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-6 [&::-webkit-details-marker]:hidden">
            <h3 className="text-text text-[1.0625rem] leading-snug font-semibold tracking-tight md:text-lg">
              {item.question}
            </h3>
            <span
              aria-hidden
              className="border-line-strong text-text group-hover:border-text mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border transition-transform duration-300 ease-(--ease) group-open:rotate-45"
            >
              <Plus strokeWidth={1.5} className="size-4" />
            </span>
          </summary>
          <p className="text-text-sub fade-in max-w-[62ch] pr-12 pb-7">
            {item.answer}
            {item.link && (
              <>
                {' '}
                <Link href={item.link.url} className="link-u">
                  {item.link.label}
                </Link>
              </>
            )}
          </p>
        </details>
      ))}
    </div>
  );
}
