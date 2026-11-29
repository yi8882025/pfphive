import { ApparelRateLimitError } from '@/shared/lib/apparel-rate-error';
import { recordEvent } from '@/shared/services/user-events';

export async function apparelReservationError(
  error: unknown,
  userId: string,
  endpoint: string
) {
  if (error instanceof ApparelRateLimitError) {
    await recordEvent({
      kind: 'rate_limited',
      userId,
      detail: { endpoint, ...error.detail },
    });
    return Response.json(
      { code: -1, message: 'rate_limited', data: error.detail },
      {
        status: 429,
        headers: {
          'Retry-After': String(error.detail.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      }
    );
  }
  // Database errors can contain SQL, credentials and private values. Log only
  // the operation; never turn an infrastructure failure into a user limit event.
  console.error('apparel_reservation_unavailable', { endpoint });
  return Response.json(
    { code: -1, message: 'generation_unavailable' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  );
}
