export const dynamic = 'force-dynamic';

// Liveness only: no user information, credentials, provider calls or DB writes.
export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
