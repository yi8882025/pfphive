import { and, desc, eq, inArray, sql } from 'drizzle-orm';

import { db } from '@/core/db';
import { pfpDownload, pfpImage, pfpImageTag, pfpSet, pfpTag } from '@/config/db/schema.sqlite';

/**
 * PFPHive gallery data access (spec §3–§5).
 * Status flow: review → published | rejected (draft = imported but hidden).
 */

export type PfpStatus = 'draft' | 'review' | 'published' | 'rejected';
export type PfpImageRow = typeof pfpImage.$inferSelect;
export type PfpTagRow = typeof pfpTag.$inferSelect;
export type PfpImageWithTags = PfpImageRow & { tags: Array<Pick<PfpTagRow, 'slug' | 'dimension' | 'nameEn'>> };

/* ----------------------------- tag vocabulary ----------------------------- */

/** Six fixed dimensions, first version (spec §3). */
export const TAG_VOCAB: Record<string, string[]> = {
  style: ['anime', 'chibi', 'manga', 'pixel', '3d', 'cartoon', 'aesthetic', 'retro', 'cyberpunk', 'soft-pastel', 'gothic'],
  gender: ['male', 'female', 'neutral', 'couple'],
  mood: ['cute', 'dark', 'moody', 'cool', 'funny', 'sad', 'dreamy', 'aggressive'],
  color: ['black', 'white', 'purple', 'pink', 'red', 'blue', 'green', 'yellow', 'orange', 'multicolor'],
  subject: ['girl', 'boy', 'cat', 'dog', 'fox', 'demon', 'angel', 'vampire', 'samurai', 'mecha', 'landscape', 'object', 'abstract'],
  platform: ['discord-pfp', 'discord-banner', 'server-icon', 'instagram', 'tiktok', 'steam'],
};

const titleCase = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** Inserts any missing vocabulary tags. Safe to run repeatedly. */
export async function ensureTags() {
  const existing = await db().select({ slug: pfpTag.slug }).from(pfpTag);
  const have = new Set(existing.map((r: { slug: string }) => r.slug));
  const rows = Object.entries(TAG_VOCAB).flatMap(([dimension, slugs]) =>
    slugs.filter((s) => !have.has(s)).map((slug) => ({ slug, dimension, nameEn: titleCase(slug) }))
  );
  if (rows.length) await db().insert(pfpTag).values(rows);
  return rows.length;
}

export async function getAllTags(): Promise<PfpTagRow[]> {
  return db().select().from(pfpTag).orderBy(pfpTag.dimension, pfpTag.slug);
}

/** Recomputes pfp_tag.count from published images. */
export async function recountTags() {
  await db().run(
    sql`update pfp_tag set count = (select count(*) from pfp_image_tag it join pfp_image i on i.id = it.image_id where it.tag_id = pfp_tag.id and i.status = 'published')`
  );
}

/* ------------------------------- reading -------------------------------- */

async function attachTags(rows: PfpImageRow[]): Promise<PfpImageWithTags[]> {
  if (!rows.length) return [];
  const links = await db()
    .select({ imageId: pfpImageTag.imageId, slug: pfpTag.slug, dimension: pfpTag.dimension, nameEn: pfpTag.nameEn })
    .from(pfpImageTag)
    .innerJoin(pfpTag, eq(pfpTag.id, pfpImageTag.tagId))
    .where(
      inArray(
        pfpImageTag.imageId,
        rows.map((r) => r.id)
      )
    );
  const byImage = new Map<number, PfpImageWithTags['tags']>();
  for (const l of links as Array<{ imageId: number; slug: string; dimension: string; nameEn: string }>) {
    const list = byImage.get(l.imageId) ?? [];
    list.push({ slug: l.slug, dimension: l.dimension, nameEn: l.nameEn });
    byImage.set(l.imageId, list);
  }
  return rows.map((r) => ({ ...r, tags: byImage.get(r.id) ?? [] }));
}

export async function listImages({ status, batch, page = 1, limit = 48 }: { status?: PfpStatus | 'all'; batch?: string; page?: number; limit?: number }) {
  const where = and(status && status !== 'all' ? eq(pfpImage.status, status) : undefined, batch ? eq(pfpImage.batch, batch) : undefined);
  const rows = await db()
    .select()
    .from(pfpImage)
    .where(where)
    .orderBy(status === 'published' ? desc(pfpImage.publishedAt) : pfpImage.id)
    .limit(limit)
    .offset((page - 1) * limit);
  const [{ n }] = await db().select({ n: sql<number>`count(*)` }).from(pfpImage).where(where);
  return { items: await attachTags(rows), total: Number(n) };
}

export async function statusCounts(batch?: string) {
  const rows = await db()
    .select({ status: pfpImage.status, n: sql<number>`count(*)` })
    .from(pfpImage)
    .where(batch ? eq(pfpImage.batch, batch) : undefined)
    .groupBy(pfpImage.status);
  const out: Record<string, number> = { draft: 0, review: 0, published: 0, rejected: 0 };
  for (const r of rows as Array<{ status: string; n: number }>) out[r.status] = Number(r.n);
  return out;
}

/** Per-batch report: counts, pass rate over reviewed images, cost. */
export async function batchStats() {
  const rows = await db()
    .select({
      batch: pfpImage.batch,
      total: sql<number>`count(*)`,
      published: sql<number>`sum(case when ${pfpImage.status} = 'published' then 1 else 0 end)`,
      rejected: sql<number>`sum(case when ${pfpImage.status} = 'rejected' then 1 else 0 end)`,
      review: sql<number>`sum(case when ${pfpImage.status} = 'review' then 1 else 0 end)`,
      costMicros: sql<number>`sum(${pfpImage.costMicros})`,
      firstAt: sql<number>`min(${pfpImage.createdAt})`,
    })
    .from(pfpImage)
    .groupBy(pfpImage.batch)
    .orderBy(desc(sql`min(${pfpImage.createdAt})`));
  return (rows as Array<Record<string, number | string>>).map((r) => {
    const published = Number(r.published);
    const rejected = Number(r.rejected);
    const reviewed = published + rejected;
    return {
      batch: String(r.batch || '(no batch)'),
      total: Number(r.total),
      published,
      rejected,
      review: Number(r.review),
      costUsd: Number(r.costMicros || 0) / 1e6,
      passRate: reviewed ? published / reviewed : null,
    };
  });
}

/**
 * Published images carrying ALL of `tags` (slugs), optionally of one type.
 * sort: trending = downloads in the last 7 days, top = all-time downloads, new = published date.
 */
export async function getPublished({
  tags = [],
  type,
  sort = 'top',
  limit = 24,
  offset = 0,
}: {
  tags?: string[];
  type?: 'pfp' | 'banner' | 'icon';
  sort?: 'trending' | 'top' | 'new';
  limit?: number;
  offset?: number;
}) {
  const conds = [eq(pfpImage.status, 'published')];
  if (type) conds.push(eq(pfpImage.type, type));
  if (tags.length) {
    conds.push(
      sql`${pfpImage.id} in (select it.image_id from pfp_image_tag it join pfp_tag t on t.id = it.tag_id where t.slug in (${sql.join(
        tags.map((t) => sql`${t}`),
        sql`, `
      )}) group by it.image_id having count(distinct t.slug) = ${tags.length})`
    );
  }
  const order =
    sort === 'new'
      ? [desc(pfpImage.publishedAt)]
      : sort === 'trending'
        ? [desc(sql`(select count(*) from pfp_download d where d.image_id = ${pfpImage.id} and d.created_at > (cast((julianday('now') - 2440587.5)*86400000 as integer) - 604800000))`), desc(pfpImage.downloads)]
        : [desc(pfpImage.downloads), desc(pfpImage.publishedAt)];
  const rows = await db()
    .select()
    .from(pfpImage)
    .where(and(...conds))
    .orderBy(...order)
    .limit(limit)
    .offset(offset);
  const [{ n }] = await db().select({ n: sql<number>`count(*)` }).from(pfpImage).where(and(...conds));
  return { items: await attachTags(rows), total: Number(n) };
}

export async function getSetsWithImages(limit = 6) {
  const sets = await db().select().from(pfpSet).orderBy(desc(pfpSet.createdAt)).limit(limit);
  if (!sets.length) return [];
  const imgs = await db()
    .select()
    .from(pfpImage)
    .where(and(eq(pfpImage.status, 'published'), inArray(pfpImage.setId, sets.map((s: { id: number }) => s.id))));
  return sets.map((s: typeof pfpSet.$inferSelect) => ({ ...s, images: (imgs as PfpImageRow[]).filter((i) => i.setId === s.id) }));
}

/* ------------------------------- writing -------------------------------- */

export async function reviewImages(ids: number[], action: 'publish' | 'reject' | 'review', reviewer: string, reason = '') {
  if (!ids.length) return;
  const now = new Date();
  const patch =
    action === 'publish'
      ? { status: 'published', publishedAt: now, rejectReason: '' }
      : action === 'reject'
        ? { status: 'rejected', publishedAt: null, rejectReason: reason.slice(0, 200) }
        : { status: 'review', publishedAt: null, rejectReason: '' };
  await db()
    .update(pfpImage)
    .set({ ...patch, reviewedBy: reviewer, reviewedAt: now })
    .where(inArray(pfpImage.id, ids));
  await recountTags();
}

/** Replaces an image's tags with `slugs` (unknown slugs are ignored). */
export async function setImageTags(imageId: number, slugs: string[]) {
  const tags = slugs.length ? await db().select({ id: pfpTag.id }).from(pfpTag).where(inArray(pfpTag.slug, slugs)) : [];
  await db().delete(pfpImageTag).where(eq(pfpImageTag.imageId, imageId));
  if (tags.length) await db().insert(pfpImageTag).values(tags.map((t: { id: number }) => ({ imageId, tagId: t.id })));
  await recountTags();
}

export async function updateAlt(imageId: number, altEn: string) {
  await db().update(pfpImage).set({ altEn: altEn.slice(0, 160) }).where(eq(pfpImage.id, imageId));
}

export async function recordDownload(imageId: number, size: string, platform: string) {
  const [row] = await db().select({ id: pfpImage.id }).from(pfpImage).where(and(eq(pfpImage.id, imageId), eq(pfpImage.status, 'published')));
  if (!row) return false;
  await db().insert(pfpDownload).values({ imageId, size: size.slice(0, 20), platform: platform.slice(0, 20) });
  await db()
    .update(pfpImage)
    .set({ downloads: sql`${pfpImage.downloads} + 1` })
    .where(eq(pfpImage.id, imageId));
  return true;
}
