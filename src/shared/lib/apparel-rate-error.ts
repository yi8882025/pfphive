export interface ApparelRateLimitDetail {
  limit: number;
  windowMinutes: number;
  requested: number;
  used: number;
  held: number;
  remaining: number;
  retryAfterSeconds: number;
}

/** Only this explicit capacity decision may be reported as rate limiting. */
export class ApparelRateLimitError extends Error {
  constructor(public readonly detail: ApparelRateLimitDetail) {
    super('rate_limited');
    this.name = 'ApparelRateLimitError';
  }
}
