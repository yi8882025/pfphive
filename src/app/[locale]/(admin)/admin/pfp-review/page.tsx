import { setRequestLocale } from 'next-intl/server';

import { requireAdminAccess } from '@/core/rbac/permission';
import { Header, Main, MainHeader } from '@/shared/blocks/dashboard';
import { batchStats, ensureTags, listImages, statusCounts, TAG_VOCAB, type PfpStatus } from '@/shared/models/pfp';
import type { Crumb } from '@/shared/types/blocks/common';

import { ReviewBoard, type ReviewItem } from './ReviewBoard';

const STATUSES: Array<PfpStatus | 'all'> = ['review', 'published', 'rejected', 'draft', 'all'];

export default async function PfpReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string; batch?: string; page?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdminAccess({ redirectUrl: '/admin/no-permission', locale });

  const sp = await searchParams;
  const status = (STATUSES.includes(sp.status as PfpStatus) ? sp.status : 'review') as PfpStatus | 'all';
  const batch = sp.batch || undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  await ensureTags();
  const [{ items, total }, counts, batches] = await Promise.all([listImages({ status, batch, page, limit: 60 }), statusCounts(batch), batchStats()]);

  const data: ReviewItem[] = items.map((r) => ({
    id: r.id,
    src: r.fileKey,
    type: r.type,
    status: r.status,
    batch: r.batch,
    prompt: r.prompt,
    alt: r.altEn,
    mainColor: r.mainColor,
    rejectReason: r.rejectReason,
    setId: r.setId,
    tags: r.tags.map((t) => t.slug),
  }));

  const crumbs: Crumb[] = [
    { title: 'Admin', url: '/admin' },
    { title: 'PFP review', is_active: true },
  ];

  return (
    <>
      <Header crumbs={crumbs} />
      <Main>
        <MainHeader title="PFP review queue" description="Approve, reject or retag generated images. Keyboard: ←→↑↓ move · A approve · R reject · X select · Shift+A approve selected · U back to review." />
        <ReviewBoard
          items={data}
          total={total}
          page={page}
          pageSize={60}
          status={status}
          batch={batch ?? ''}
          counts={counts}
          batches={batches}
          vocab={TAG_VOCAB}
        />
      </Main>
    </>
  );
}
