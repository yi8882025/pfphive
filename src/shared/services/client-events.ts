import { catalogSupportArm } from '@/shared/lib/catalog-support';
import { envConfigs } from '@/config';
import { events, isEventKind, filterEventDetail } from '@/config/events';
import { getCookieFromHeader } from '@/shared/lib/cookie';
import { recordEvent, isCrawler, visitorPattern } from './user-events';
import {
  INTERNAL_ANALYTICS_COOKIE,
  internalAnalyticsPath,
} from '@/shared/lib/analytics-policy';

// Per-instance bounded fixed windows. IP and user keys are independent of cookies.
const windows = new Map<string, { at: number; count: number }>();
export function eventRateAllowed(
  ip: string,
  userId: string | undefined,
  kind: string,
  now = Date.now()
) {
  for (const [key, value] of windows)
    if (now - value.at >= 60000) windows.delete(key);
  const keys: [string, number][] = [[`ip:${ip}`, 60]];
  if (userId) keys.push([`user:${userId}:${kind}`, 20]);
  if (windows.size > 10000) return false;
  let allowed = true;
  for (const [key, max] of keys) {
    const value = windows.get(key) || { at: now, count: 0 };
    value.count++;
    windows.set(key, value);
    if (value.count > max) allowed = false;
  }
  return allowed;
}
export async function receiveClientEvent(
  req: Request,
  getUser: () => Promise<{ id: string; utmSource?: string } | null | undefined>,
  database?: any
) {
  const url = new URL(req.url);
  const origin = req.headers.get('origin');
  let appOrigin: string | undefined;
  try {
    appOrigin = new URL(envConfigs.app_url).origin;
  } catch {
    // Invalid configuration cannot widen the allowed origins.
  }
  const sameOrigin =
    origin !== null
      ? origin === url.origin || origin === appOrigin
      : req.headers.get('sec-fetch-site') === 'same-origin';
  if (!sameOrigin || req.headers.get('sec-fetch-site') === 'cross-site')
    return new Response(null, { status: 403 });
  if (
    getCookieFromHeader(
      req.headers.get('cookie'),
      INTERNAL_ANALYTICS_COOKIE
    ) === '1'
  )
    return new Response(null, { status: 204 });
  if (isCrawler(req.headers.get('user-agent') || ''))
    return new Response(null, { status: 204 });
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';
  if (!eventRateAllowed(ip, undefined, 'request'))
    return new Response(null, { status: 429 });
  if (Number(req.headers.get('content-length')) > 4096)
    return new Response(null, { status: 413 });
  const raw = await req.text();
  if (raw.length > 4096) return new Response(null, { status: 413 });
  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const kind = body?.kind;
  if (!isEventKind(kind) || !events[kind].client)
    return new Response(null, { status: 400 });
  const user = await getUser();
  if (kind !== 'visit' && !user) return new Response(null, { status: 401 });
  // Independent user scope, even if the IP changes. Do not increment IP twice.
  if (user && !eventRateAllowed(`authenticated:${ip}`, user.id, kind)) {
    await recordEvent(
      {
        id: `event-limit:${user.id}:${Math.floor(Date.now() / 60000)}`,
        kind: 'rate_limited',
        userId: user.id,
        detail: { endpoint: '/api/events' },
      },
      database
    );
    return new Response(null, { status: 429 });
  }
  const detail = filterEventDetail(kind, body.detail);
  if (typeof detail.path === 'string' && internalAnalyticsPath(detail.path))
    return new Response(null, { status: 204 });
  if (kind === 'catalog_support_exposure' && user) {
    const variant = catalogSupportArm(user.id);
    if (variant && variant === detail.variant) {
      await recordEvent({
        id: 'catalog-support-v1:' + user.id,
        userId: user.id,
        kind,
        detail: { variant },
        source: 'client',
      }, database);
    }
    return new Response(null, { status: 204 });
  }
  if (kind === 'visit') {
    if (user) return new Response(null, { status: 204 });
    const visitorId =
      getCookieFromHeader(req.headers.get('cookie'), 'gmt_vid') || '';
    if (
      !visitorPattern.test(visitorId) ||
      typeof detail.path !== 'string' ||
      !/^\/(?!\/)/.test(detail.path)
    )
      return new Response(null, { status: 400 });
    await recordEvent(
      {
        id: `visit:${visitorId}`,
        visitorId,
        kind: 'visit',
        detail,
        source: 'client',
      },
      database
    );
  } else
    await recordEvent(
      {
        userId: user!.id,
        kind: kind,
        detail: { ...detail, source: user?.utmSource || 'unknown' },
        source: 'client',
      },
      database
    );
  return new Response(null, { status: 204 });
}
