import { setRequestLocale } from 'next-intl/server';

import { FavoritesView } from '@/shared/pfp/client';
import { brand, galleryLabels } from '@/shared/pfp/Inner';
import { uiFor } from '@/shared/pfp/ui';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return { title: { absolute: `${uiFor(locale).favTitle} | ${brand()}` }, robots: { index: false, follow: true } };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ui = uiFor(locale);
  const labels = await galleryLabels();
  return (
    <>
      <section className="ph-ihero ph-favhero">
        <div className="ph-orb ph-o1" />
        <div className="ph-orb ph-o2" />
        <div className="ph-gridbg" />
        <div className="ph-wrap">
          <h1 className="ph-dh1">
            <span className="ph-gt">♥</span> {ui.favTitle}
          </h1>
          <p className="ph-ilead">{ui.favLead}</p>
        </div>
      </section>
      <div className="ph-wrap ph-sec">
        <FavoritesView labels={labels} empty={ui.favEmpty} browse={ui.favBrowse} />
      </div>
    </>
  );
}
