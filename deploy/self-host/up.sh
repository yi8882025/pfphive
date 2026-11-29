#!/bin/bash
# Runs on 31.97.70.54: start/replace the pfphive container from a built tag, then smoke-check it locally.
set -euo pipefail
TAG=$1
B=/opt/pfphive
. "$B/shared/build.env"
cat > "$B/compose.yaml" <<EOF
services:
  pfphive:
    image: pfphive:$TAG
    container_name: pfphive
    restart: unless-stopped
    env_file: $B/shared/runtime.env
    ports:
      - "127.0.0.1:3050:3000"
    volumes:
      - $B/shared/data:/data
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3000/api/health"]
      interval: 30s
      timeout: 5s
      retries: 3
EOF
cd "$B"
docker compose -p pfphive up -d >/dev/null 2>&1
sleep 12
echo "container: $(docker ps --filter name=^pfphive$ --format '{{.Status}}')"
for p in / /zh /pt /pt/pfps/whatsapp /pricing /pfps/anime /pfp/girl-anime-cute-pink-13 /pfps/nope /robots.txt /sitemap.xml /api/health /sign-up; do
  code=$(curl -s -o /tmp/pfp-check.html -w '%{http_code}' -H "Host: ${APP_URL#https://}" -H 'X-Forwarded-Proto: https' "http://127.0.0.1:3050$p" || echo ERR)
  title=$(grep -o '<title>[^<]*' /tmp/pfp-check.html | head -1 | cut -c8-70 || true)
  echo "$code $p $title"
done
echo "--- robots.txt"; curl -s -H 'Host: pfphive.com' http://127.0.0.1:3050/robots.txt | head -6
echo "--- log errors"; docker logs pfphive 2>&1 | grep -iE 'error|warn|fail' | grep -viE 'secret|key|token' | tail -15
