import { recordDownload } from '@/shared/models/pfp';

/** Counts a gallery download (used for "Most downloaded"). Body: {id, size, platform}. */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { id?: unknown; size?: unknown; platform?: unknown };
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 400 });
    const ok = await recordDownload(id, String(body.size ?? ''), String(body.platform ?? ''));
    return new Response(null, { status: ok ? 204 : 404 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
