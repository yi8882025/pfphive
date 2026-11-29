import { useTranslations } from 'next-intl';
import { shotExamples } from '@/config/apparel-examples';
import { Link } from '@/core/i18n/navigation';
import { ExamplePair } from './example-pair';

/** New evidence lives within the existing examples section; old cases stay put. */
export function NewExamples({ compact = false }: { compact?: boolean }) {
  const t = useTranslations('pages.examples.v3');
  const examples = shotExamples(
    compact
      ? ['V1', 'V3', 'V4', 'V7']
      : ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8']
  );
  return (
    <div className="mt-12 min-w-0" data-new-examples>
      <h3 className="display-sm">{t('title')}</h3>
      <p className="text-text-sub mt-3 max-w-[72ch]">{t('intro')}</p>
      <div className="mt-7 grid min-w-0 gap-x-8 gap-y-10 md:grid-cols-2">
        {examples.map((example) => (
          <ExamplePair
            key={example.id}
            example={example}
            details
            sizes="(min-width: 768px) 42vw, 90vw"
          />
        ))}
      </div>
      <Link href="/examples" className="link-u mt-6 inline-block">
        {t('view_all')}
      </Link>
    </div>
  );
}
