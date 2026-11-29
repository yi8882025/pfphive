import { betterAuth, type BetterAuthOptions } from 'better-auth';

import { envConfigs } from '@/config';
import { locales, defaultLocale } from '@/config/locale';
import { getAdminPasswordAuthOptions } from '@/core/auth/admin-password';
import { getAllConfigs } from '@/shared/models/config';

export const dynamic = 'force-dynamic';

function error(status: number, message: string) {
  return Response.json(
    { message },
    {
      status,
      headers: { 'Cache-Control': 'private, no-store' },
    },
  );
}

export async function POST(request: Request) {
  // A browser password submission must come from our own configured origin.
  const origin = request.headers.get('origin');
  const expectedOrigin = new URL(envConfigs.app_url).origin;
  if (origin !== expectedOrigin) return error(403, 'Invalid origin');
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return error(400, 'Invalid request');
  }
  // Bound streamed bodies as well as requests without Content-Length.
  const reader = request.body?.getReader();
  if (!reader) return error(400, 'Invalid request');
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      await reader.cancel();
      return error(413, 'Invalid request');
    }
    chunks.push(value);
  }
  let body;
  try {
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return error(400, 'Invalid request');
  }
  if (
    !body ||
    typeof body.email !== 'string' ||
    typeof body.password !== 'string'
  ) {
    return error(400, 'Invalid request');
  }
  const locale = locales.includes(body.locale) ? body.locale : defaultLocale;
  const callbackURL = locale === defaultLocale ? '/admin' : `/${locale}/admin`;
  const options = await getAdminPasswordAuthOptions(await getAllConfigs());
  const auth = betterAuth(options as BetterAuthOptions);
  // Route through the real handler so its existing IP-based password limiter,
  // origin checks, password verification and signed session cookies all apply.
  // The client cannot select another auth endpoint or an external redirect.
  const url = new URL(
    '/api/auth/sign-in/email',
    envConfigs.auth_url || envConfigs.app_url,
  );
  const response = await auth.handler(
    new Request(url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify({
        email: body.email.trim().toLowerCase(),
        password: body.password,
        callbackURL,
      }),
    }),
  );
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
