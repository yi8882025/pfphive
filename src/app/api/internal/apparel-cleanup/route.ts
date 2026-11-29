import { validCleanupAuthorization } from '@/shared/lib/internal-auth';
import { cleanupApparelTasks } from '@/shared/services/apparel-cleanup';
export const runtime = 'nodejs';
export const maxDuration = 300;
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (
    !validCleanupAuthorization(
      request.headers.get('authorization'),
      process.env.APPAREL_CLEANUP_SECRET
    )
  )
    return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  const result = await cleanupApparelTasks();
  return Response.json(result, { status: result.errors ? 500 : 200, headers });
}
