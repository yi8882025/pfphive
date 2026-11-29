import { getUserInfo } from '@/shared/models/user';
import { receiveClientEvent } from '@/shared/services/client-events';
// Public ingestion, never an admin read endpoint. Authenticated kinds use session
// ownership; visit is explicitly anonymous. Admin reads retain requirePermission.
export async function POST(req: Request) {
  try {
    return await receiveClientEvent(req, getUserInfo);
  } catch {
    return new Response(null, { status: 503 });
  }
}
