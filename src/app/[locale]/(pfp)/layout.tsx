import '@/shared/pfp/pfp.css';
import '@/shared/pfp/pfp-inner.css';

import { getTranslations } from 'next-intl/server';

import { phBody, phDisplay } from '@/shared/pfp/fonts';
import { Footer, Header } from '@/shared/pfp/Shell';

export default async function PfpLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('pfp');
  return (
    <div className={`ph ${phDisplay.variable} ${phBody.variable}`}>
      <a href="#main" className="ph-skip">
        {t('skip')}
      </a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
    </div>
  );
}
