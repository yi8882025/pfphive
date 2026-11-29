#!/bin/bash
# Upload public/pfp/*.webp to R2 bucket pfphive-public under the same key (pfp/<file>).
# Skips files already listed in work/deploy/r2-uploaded.txt. Run again after publishing new batches.
set -uo pipefail
cd /Users/yisir/Documents/Codex/pfphive
DONE=work/deploy/r2-uploaded.txt
touch "$DONE"
W="npx --yes wrangler@4"
n=0; fail=0
for f in public/pfp/*.webp; do
  name=$(basename "$f")
  grep -qxF "$name" "$DONE" && continue
  if $W r2 object put "pfphive-public/pfp/$name" --file "$f" --remote \
      --content-type image/webp \
      --cache-control "public, max-age=31536000, immutable" \
      --content-disposition "attachment; filename=\"$name\"" >/dev/null 2>&1; then
    echo "$name" >> "$DONE"; n=$((n+1))
  else
    echo "FAIL $name"; fail=$((fail+1))
  fi
done
echo "uploaded $n, failed $fail, total listed $(wc -l < "$DONE")"
