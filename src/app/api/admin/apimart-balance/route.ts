import { canAccessAdmin } from '@/core/rbac';
import { getUserInfo } from '@/shared/models/user';
import {
  BalanceRequestError,
  readApimartApiKey,
  requestApimartBalance,
} from '@/shared/services/apimart-balance';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  Vary: 'Cookie',
};

export async function GET() {
  const user = await getUserInfo();
  if (!user || !(await canAccessAdmin(user.id)))
    return Response.json({ error: 'not_found' }, { status: 404, headers });
  try {
    const balance = await requestApimartBalance(await readApimartApiKey());
    return Response.json({ balance }, { headers });
  } catch (error) {
    const failure = error instanceof BalanceRequestError ? error : null;
    return Response.json(
      { error: failure?.code || 'settings', httpStatus: failure?.httpStatus },
      { status: 502, headers }
    );
  }
}
