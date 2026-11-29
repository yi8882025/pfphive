import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

import { pageById } from '@/shared/pfp/content';
import { loadLive } from '@/shared/pfp/data';
import { TagView } from '@/shared/pfp/GalleryPage';
import { galleryMetadata } from '@/shared/pfp/Inner';
import { siteFor } from '@/shared/pfp/site';

type Props = { params: Promise<{ locale: string; slug: string }> };

// gallery reads published images from the database; refresh every 5 minutes
export const revalidate = 300;

// Rendered per request like the home page ([locale] has no static params and the shell reads the request).
// Unknown slugs 404 via find()/notFound().
const find = (locale: string, slug: string) => {
  const p = siteFor(locale).byId[slug] ?? pageById[slug];
  return p?.kind === 'tag' ? p : undefined;
};

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const p = find(locale, slug);
  if (!p) return {};
  await loadLive();
  return galleryMetadata(p, locale);
}

export default async function Page({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const p = find(locale, slug);
  if (!p) notFound();
  return <TagView p={p} />;
}
