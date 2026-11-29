# syntax=docker/dockerfile:1
FROM node:22-alpine@sha256:fe4f6d74e20370acb04ad889077d14d0f64a9c8ea6a42bc60cddf1e844699914 AS dependencies
RUN apk add --no-cache libc6-compat && npm install --global pnpm@10.18.3
WORKDIR /app
COPY package.json pnpm-lock.yaml source.config.ts next.config.mjs ./
RUN pnpm install --frozen-lockfile

FROM dependencies AS build
COPY . .
# Public build values only. Production credentials are supplied at runtime.
ARG NEXT_PUBLIC_APP_URL
ARG SITE_INDEXABLE=false
ENV VERCEL_ENV=production NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS=--max-old-space-size=4096
# Deliberately bypass vercel-build: migrating hosts must never migrate the DB.
RUN pnpm exec next build --webpack

FROM node:22-alpine@sha256:fe4f6d74e20370acb04ad889077d14d0f64a9c8ea6a42bc60cddf1e844699914 AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
# libsql selects its native binding dynamically; Next's standalone trace omits it.
# Keep this version aligned with pnpm-lock.yaml, using the build's installed package.
COPY --from=dependencies --chown=nextjs:nodejs /app/node_modules/.pnpm/@libsql+linux-x64-musl@0.5.22/node_modules/@libsql/linux-x64-musl ./node_modules/@libsql/linux-x64-musl
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
