import { allImages } from '@/shared/pfp/data';

/** Published images by id, for the favorites page. GET ?ids=1,2,3 (max 500). */
export async function GET(req: Request) {
  const ids = new Set(
    (new URL(req.url).searchParams.get('ids') ?? '')
      .split(',')
      .slice(0, 500)
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0)
  );
  if (!ids.size) return Response.json([]);
  const list = (await allImages()).filter((x) => ids.has(x.id));
  return Response.json(list, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
