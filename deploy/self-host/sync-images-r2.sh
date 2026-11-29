#!/bin/bash
# Upload gallery files + their width variants to R2 bucket pfphive-public (run after publishing a batch):
#   bash deploy/self-host/sync-images-r2.sh
# Needs wrangler logged in to the Cloudflare account. Keys already uploaded are listed in
# work/deploy/r2-keys.txt and skipped. Originals get content-disposition: attachment (download links).
set -uo pipefail
cd "$(dirname "$0")/../.."
DONE=work/deploy/r2-keys.txt
mkdir -p work/deploy && touch "$DONE"
node scripts/pfp-thumbs.mjs public/pfp work/thumbs

TODO=$(mktemp)
for f in public/pfp/*.webp; do n=$(basename "$f"); echo "pfp/$n $f"; done > "$TODO.all"
for f in work/thumbs/w*/*.webp; do [ -e "$f" ] || continue; w=$(basename "$(dirname "$f")"); echo "pfp/$w/$(basename "$f") $f"; done >> "$TODO.all"
awk 'NR==FNR { done[$0] = 1; next } !($1 in done)' "$DONE" "$TODO.all" > "$TODO"
echo "to upload: $(wc -l < "$TODO")"

put() {
  key=$1; file=$2; name=$(basename "$file")
  extra=()
  case "$key" in pfp/w*) ;; *) extra=(--content-disposition "attachment; filename=\"$name\"") ;; esac
  if npx --yes wrangler@4 r2 object put "pfphive-public/$key" --file "$file" --remote \
      --content-type image/webp --cache-control "public, max-age=31536000, immutable" "${extra[@]}" >/dev/null 2>&1; then
    echo "$key" >> "$DONE"
  else
    echo "FAIL $key"
  fi
}
export -f put
export DONE
xargs -P 6 -L 1 bash -c 'put "$0" "$1"' < "$TODO"
echo "done; listed $(wc -l < "$DONE"); failures above (rerun to retry)"
rm -f "$TODO" "$TODO.all"
