import { useTranslations } from 'next-intl';
import { Camera, Shirt, CreditCard } from 'lucide-react';
import { shotExamples } from '@/config/apparel-examples';
import { ClientMessages } from '@/shared/blocks/common/client-messages';
import { DetailEvidence } from './detail-evidence';
import { TryYourPhoto } from './try-your-photo';
import { Section, SectionHead } from './section';

export function ExampleActions({ href }: { href?: string }) {
  const t = useTranslations('landing.conversion');
  return (
    <div
      data-example-actions
      className="mt-10 flex min-w-0 flex-col items-start gap-5 rounded-2xl border border-line bg-card p-5 md:mt-12 md:flex-row md:items-center md:justify-between md:p-7"
    >
      <div className="min-w-0">
        <h3 className="text-xl font-semibold text-text">{t('start_title')}</h3>
        <p className="mt-2 max-w-[54ch] text-sm text-text-sub">
          {t('start_note')}
        </p>
      </div>
      <TryYourPhoto href={href} label={t('try')} />
    </div>
  );
}
export function SellerBenefits() {
  const t = useTranslations('landing.conversion');
  const items = t.raw('benefits') as { title: string; body: string }[];
  const icons = [Camera, Shirt, CreditCard];
  return (
    <Section tone="sub">
      <div data-seller-benefits>
        <SectionHead title={t('title')} />
        <ul className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
          {items.map((item, i) => {
            const Icon = icons[i];
            return (
              <li key={item.title} className="min-w-0">
                <Icon
                  aria-hidden
                  strokeWidth={1.5}
                  className="size-7 text-primary"
                />
                <h3 className="mt-4 text-lg font-semibold text-text">
                  {item.title}
                </h3>
                <p className="mt-2 max-w-[42ch] text-text-sub">{item.body}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}
export function DetailEvidenceBlock() {
  const t = useTranslations('landing.conversion');
  return (
    <Section>
      <SectionHead title={t('detail_title')} intro={t('detail_note')} />
      <ClientMessages
        namespaces={['apparel.example', 'pages.examples.interaction']}
      >
        <DetailEvidence
          examples={shotExamples(['G10', 'M1', 'D17G'])}
          labels={t.raw('detail_labels') as string[]}
          openLabel={t('open')}
        />
      </ClientMessages>
    </Section>
  );
}
