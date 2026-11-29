import {
  SINGLE_IMAGE_PRODUCT_ID,
  imageIdFromCheckoutInfo,
} from '@/shared/lib/single-image';
import {
  and,
  count,
  eq,
  gt,
  isNotNull,
  isNull,
  like,
  ne,
  or,
} from 'drizzle-orm';
import { aiTask, order, user } from '@/config/db/schema';
import { db } from '@/core/db';
import {
  TRIAL_POLICY,
  LEGACY_TRIAL_POLICY,
  TRIAL_STANDARD_LIMIT,
} from '@/shared/lib/trial-policy';

/** Only a settled, positive-value order unlocks clean previews and downloads. */
export async function hasSuccessfulPurchase(
  userId: string,
  database: any = db()
) {
  const [paid] = await database
    .select({ id: order.id })
    .from(order)
    .where(
      and(
        eq(order.userId, userId),
        isNotNull(order.paidAt),
        gt(order.amount, 0),
        or(
          isNull(order.productId),
          ne(order.productId, SINGLE_IMAGE_PRODUCT_ID)
        )
      )
    )
    .limit(1);
  return !!paid;
}

/** Single-image receipts unlock only their original, server-validated task. */
export async function getImageDownloadAccess(
  userId: string,
  database: any = db()
) {
  const [allImages, receipts] = await Promise.all([
    hasSuccessfulPurchase(userId, database),
    database
      .select({ checkoutInfo: order.checkoutInfo })
      .from(order)
      .where(
        and(
          eq(order.userId, userId),
          eq(order.productId, SINGLE_IMAGE_PRODUCT_ID),
          eq(order.status, 'paid'),
          isNotNull(order.paidAt),
          eq(order.amount, 50)
        )
      ),
  ]);
  const imageIds = new Set<string>();
  for (const receipt of receipts) {
    const id = imageIdFromCheckoutInfo(receipt.checkoutInfo);
    if (id) imageIds.add(id);
  }
  return { allImages, imageIds };
}

export async function hasImageDownloadAccess(
  userId: string,
  imageId: string,
  database: any = db()
) {
  const access = await getImageDownloadAccess(userId, database);
  return access.allImages || access.imageIds.has(imageId);
}

/** A paid receipt unlocks the account, including its remaining trial credits. */
export async function getPurchaseAccess(userId: string, database: any = db()) {
  const [account] = await database
    .select({ policy: user.trialPolicy })
    .from(user)
    .where(eq(user.id, userId));
  if (!account) throw new Error('account_not_found');
  const canDownload = await hasSuccessfulPurchase(userId, database);
  // Standard is the only current mode; credits alone control availability.
  if (account.policy === TRIAL_POLICY)
    return {
      canDownload,
      trialPolicy: true,
      standardUnlocked: true,
      standardAvailable: true,
      standardTrialsRemaining: 0,
    };
  const trialPolicy = account.policy === LEGACY_TRIAL_POLICY;
  if (!trialPolicy)
    return {
      canDownload,
      trialPolicy: false,
      standardUnlocked: true,
      standardAvailable: true,
      standardTrialsRemaining: 0,
    };
  const standardUnlocked = !trialPolicy || canDownload;
  const [usage] = await database
    .select({ value: count() })
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        like(aiTask.scene, 'apparel-%'),
        eq(aiTask.processingMode, 'standard'),
        ne(aiTask.status, 'failed')
      )
    );
  const standardTrialsRemaining = Math.max(
    0,
    TRIAL_STANDARD_LIMIT - Number(usage.value)
  );
  return {
    canDownload,
    trialPolicy,
    standardUnlocked,
    standardAvailable: standardUnlocked || standardTrialsRemaining > 0,
    standardTrialsRemaining,
  };
}
