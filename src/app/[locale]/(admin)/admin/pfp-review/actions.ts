'use server';

import { revalidatePath } from 'next/cache';

import { canAccessAdmin } from '@/core/rbac/permission';
import { reviewImages, setImageTags, updateAlt } from '@/shared/models/pfp';
import { getSignUser } from '@/shared/models/user';

async function reviewer() {
  const user = await getSignUser();
  if (!user || !(await canAccessAdmin(user.id))) throw new Error('forbidden');
  return user.email as string;
}

function refreshGallery() {
  revalidatePath('/', 'layout');
}

export async function reviewAction(ids: number[], action: 'publish' | 'reject' | 'review', reason = '') {
  const who = await reviewer();
  const clean = ids.filter((n) => Number.isInteger(n) && n > 0).slice(0, 500);
  await reviewImages(clean, action, who, reason);
  refreshGallery();
  return { ok: true, count: clean.length };
}

export async function tagsAction(id: number, slugs: string[]) {
  await reviewer();
  await setImageTags(id, slugs.slice(0, 30));
  refreshGallery();
  return { ok: true };
}

export async function altAction(id: number, alt: string) {
  await reviewer();
  await updateAlt(id, alt);
  return { ok: true };
}
