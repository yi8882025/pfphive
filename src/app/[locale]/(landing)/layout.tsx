import '@/shared/pfp/pfp.css';
import '@/shared/pfp/pfp-inner.css';

import { getTranslations } from 'next-intl/server';

import { phBody, phDisplay } from '@/shared/pfp/fonts';
import { Footer, Header } from '@/shared/pfp/Shell';

/** Account pages (settings, payment result) inside the PFPHive header/footer. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('pfp');
  return (
    <div className={`ph ${phDisplay.variable} ${phBody.variable}`}>
      <a href="#main" className="ph-skip">
        {t('skip')}
      </a>
      <Header />
      <main id="main" className="ph-acctmain">
        <div className="ph-wrap">{children}</div>
      </main>
      <Footer />
    </div>
  );
}
