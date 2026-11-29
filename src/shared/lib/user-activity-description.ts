import type { UserActivity } from '@/shared/models/admin-user-detail';

const values: Record<string, string[]> = {
  method: ['google', 'github', 'email'],
  scene: ['trial', 'purchase', 'admin'],
  scope: ['single', 'bundle'],
  mode: ['basic', 'standard'],
  background: ['white', 'lightgray', 'wood', 'linen'],
  padding: ['tight', 'standard', 'loose'],
  inputType: ['mannequin', 'hanger', 'flatlay', 'worn'],
  reason: [
    'provider_error',
    'timeout',
    'invalid_image',
    'moderation',
    'postprocess',
    'other',
    'insufficient_credits',
    'repeated_generation_failures',
    'multiple_signups_same_ip',
  ],
};
const tools = ['ghost', 'flatlay', 'recolor', 'onmodel'];
const uuid = /[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i;

/** IDs stay available for record links/deduplication, never in explanatory text. */
export function userActivityDescription(
  event: UserActivity,
  translate: (key: string) => string
): string {
  if (!event.detail) {
    if (event.kind === 'credit' || event.kind === 'credit_return') {
      const tool = event.scene?.replace(/^apparel-/, '');
      return [event.amount, tool && tools.includes(tool) ? tool : undefined]
        .filter((value) => value !== undefined)
        .join(' · ');
    }
    return '';
  }
  return Object.entries(event.detail)
    .flatMap(([key, value]) => {
      if (
        ['taskId', 'creditId', 'transactionNo', 'transactionId'].includes(key)
      )
        return [];
      // An order number is useful for reconciliation, even if it uses UUID format.
      if (key !== 'orderNo' && uuid.test(String(value))) return [];
      if (values[key])
        return [
          translate(
            values[key].includes(String(value))
              ? `values.${key}.${value}`
              : 'unknown'
          ),
        ];
      if (key === 'tool')
        return tools.includes(String(value)) ? [String(value)] : [];
      if (['consume', 'grant'].includes(String(value))) return [];
      return [String(value)];
    })
    .join(' · ');
}
