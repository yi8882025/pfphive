import { redirect } from '@/core/i18n/navigation';
import { allImages, live } from '@/shared/pfp/data';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ in?: string }> };

// a new pick on every visit
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

/** Sends the visitor to a random published pfp, optionally from one gallery page (?in=<page id>). */
export default async function Page({ params, searchParams }: Props) {
  const [{ locale }, q] = await Promise.all([params, searchParams]);
  const all = await allImages();
  const scoped = q.in ? (live().byPage[q.in] ?? []) : [];
  const pool = scoped.length ? scoped : all.filter((x) => x.type === 'pfp');
  if (!pool.length) redirect({ href: '/pfps', locale });
  const pick = pool[Math.floor(Math.random() * pool.length)];
  redirect({ href: `/pfp/${pick.slug}`, locale });
}
