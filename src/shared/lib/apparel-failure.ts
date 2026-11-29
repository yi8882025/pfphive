export const apparelFailureReasons = [
  'provider_error',
  'timeout',
  'invalid_image',
  'moderation',
  'postprocess',
  'other',
] as const;
export type ApparelFailureReason = (typeof apparelFailureReasons)[number];

// Store only a category: provider errors may contain private URLs or user content.
export function classifyApparelFailure(
  reason: unknown,
  stage: 'provider' | 'postprocess' | 'other' = 'other'
): ApparelFailureReason {
  const message = String(
    reason instanceof Error ? reason.message : reason
  ).toLowerCase();
  if (
    /moderation|content[\s._-]*policy|safety|nsfw|content.*reject|reject.*content/.test(
      message
    )
  )
    return 'moderation';
  if (/timed.out|timeout|abort/.test(message)) return 'timeout';
  if (
    /too.small|invalid.image|unsupported|format|no.image|corrupt|dimensions/.test(
      message
    )
  )
    return 'invalid_image';
  if (stage === 'postprocess') return 'postprocess';
  if (stage === 'provider') return 'provider_error';
  return 'other';
}

export function actualProviderCost(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const cost = Number(value);
  return Number.isFinite(cost) && cost >= 0 ? cost : null;
}
