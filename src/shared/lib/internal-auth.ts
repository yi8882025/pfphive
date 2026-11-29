import { timingSafeEqual } from 'node:crypto';
export function validCleanupAuthorization(
  value: string | null,
  secret: string | undefined
) {
  if (!secret || secret.length < 32 || !value) return false;
  const expected = Buffer.from(`Bearer ${secret}`),
    actual = Buffer.from(value);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
