#!/bin/sh
set -eu
exec 9>/opt/ghostmannequin/shared/cert-renew.lock
flock -n 9 || exit 0
site=/opt/1panel/apps/openresty/openresty/www/sites/ghostmannequintool.com
certificate="$site/letsencrypt/live/ghostmannequintool.com/fullchain.pem"
before=$(sha256sum "$certificate" | cut -d ' ' -f 1)
docker run --rm --name gmt-certificate-renew --cpus=0.25 --memory=256m \
  -v "$site/letsencrypt:/etc/letsencrypt" \
  -v "$site/acme:/var/www/certbot" \
  certbot/certbot@sha256:f70ad0adbb7e117f0fe42a63c553f28ea451edabc0148757b6efcd9735acaa20 \
  certonly --webroot -w /var/www/certbot --non-interactive \
  --keep-until-expiring --cert-name ghostmannequintool.com \
  --email hello@ghostmannequintool.com --agree-tos \
  -d ghostmannequintool.com -d www.ghostmannequintool.com
after=$(sha256sum "$certificate" | cut -d ' ' -f 1)
if [ "$before" != "$after" ]; then
  docker exec 1Panel-openresty-f8Pe nginx -t
  docker exec 1Panel-openresty-f8Pe nginx -s reload
fi
