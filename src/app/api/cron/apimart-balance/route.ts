import { sendDailyBalanceAlert } from '@/shared/services/balance-alert';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
const headers = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`)
    return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  try {
    return Response.json(await sendDailyBalanceAlert(), { headers });
  } catch {
    // Do not return database errors, provider bodies or mail credentials.
    return Response.json(
      { error: 'balance_alert_failed' },
      { status: 503, headers }
    );
  }
}
