import { createHash } from 'node:crypto';

export function catalogSupportArm(userId: string) {
  if (process.env.CATALOG_SUPPORT_EXPERIMENT !== 'true') return undefined;
  const bucket = createHash('sha256').update('catalog-support-v1:' + userId).digest()[0];
  return bucket < 128 ? 'control' : 'support';
}
