import { TransferError } from './store';
export const transferHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};
export function transferJson(data: unknown, status = 200) {
  return Response.json(data, { status, headers: transferHeaders });
}
export function transferFailure(error: unknown) {
  return transferJson(
    { error: error instanceof TransferError ? error.code : 'unavailable' },
    error instanceof TransferError ? error.status : 503
  );
}
export function transferToken(request: Request) {
  return request.headers.get('authorization')?.replace(/^Bearer /, '') || '';
}
/** Client identity for per-visitor limits. IPv6 users usually control a whole
 * /64, so addresses inside one /64 count as one visitor. */
export function transferClient(request: Request) {
  const ip = (
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0] ||
    ''
  )
    .trim()
    .toLowerCase();
  if (!ip) return 'local';
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [],
    right = tail ? tail.split(':') : [];
  const groups =
    tail === undefined
      ? left
      : [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];
  return `${groups.slice(0, 4).join(':')}::/64`;
}
export function assertTransferOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const allowed = [
    new URL(request.url).origin,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.PHONE_TRANSFER_PUBLIC_URL,
  ]
    .filter(Boolean)
    .map((u) => new URL(u!).origin);
  if (!origin || !allowed.includes(origin))
    throw new TransferError('invalid_origin', 403);
}
export async function boundedBody(request: Request, limit: number) {
  if (Number(request.headers.get('content-length') || 0) > limit)
    throw new TransferError('upload_size', 413);
  const reader = request.body?.getReader();
  if (!reader) throw new TransferError('upload_invalid');
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new TransferError('upload_size', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}
