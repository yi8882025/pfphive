import { setRequestLocale } from 'next-intl/server';

import { pageById } from '@/shared/pfp/content';
import { loadLive } from '@/shared/pfp/data';
import { CategoryView } from '@/shared/pfp/GalleryPage';
import { galleryMetadata } from '@/shared/pfp/Inner';
import { siteFor } from '@/shared/pfp/site';

type Props = { params: Promise<{ locale: string }> };

// gallery reads published images from the database; refresh every 5 minutes
export const revalidate = 300;

const find = (locale: string) => siteFor(locale).byId.banners ?? pageById.banners;

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  await loadLive();
  return galleryMetadata(find(locale), locale);
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <CategoryView p={find(locale)} />;
}
