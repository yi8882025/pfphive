#!/bin/bash
# PFPHive release, run ON THE SERVER (no Mac involved):
#   bash /opt/pfphive/repo/deploy/self-host/release.sh [branch-or-commit]   (default: main)
# Pulls GitHub (read-only deploy key, ssh host alias pfphive-github), builds an image
# from that commit with the public values in /opt/pfphive/shared/build.env, then swaps
# the container (up.sh). Database and runtime.env in /opt/pfphive/shared are never touched.
# Roll back: bash /opt/pfphive/repo/deploy/self-host/up.sh <older tag from `docker images pfphive`>
set -euo pipefail
B=/opt/pfphive
REPO=$B/repo
REF=${1:-main}

[ -d "$REPO/.git" ] || git clone -q pfphive-github:yi8882025/pfphive.git "$REPO"
cd "$REPO"
git fetch -q origin
SHA=$(git rev-parse --short "origin/$REF" 2>/dev/null || git rev-parse --short "$REF")
REL=$(date +%Y%m%d-%H%M)-$SHA
mkdir -p "$B/releases/$REL" "$B/shared/logs"
git archive "$SHA" | tar -x -C "$B/releases/$REL"
# keep the checkout on the deployed commit so up.sh / this script match the release
git -c advice.detachedHead=false checkout -q "$SHA"

# public build values (not secrets): APP_URL, SITE_INDEXABLE, IMAGE_BASE, optional SUPPORT_EMAIL
. "$B/shared/build.env"
echo "release $REL for $APP_URL indexable=$SITE_INDEXABLE images=$IMAGE_BASE"
cd "$B/releases/$REL"
if ! docker build -t "pfphive:$REL" \
    --build-arg NEXT_PUBLIC_APP_URL="$APP_URL" \
    --build-arg NEXT_PUBLIC_SUPPORT_EMAIL="${SUPPORT_EMAIL:-}" \
    --build-arg NEXT_PUBLIC_PFP_IMAGE_BASE="$IMAGE_BASE" \
    --build-arg SITE_INDEXABLE="$SITE_INDEXABLE" \
    . > "$B/shared/logs/build-$REL.log" 2>&1; then
  echo "build FAILED, live container unchanged"; tail -40 "$B/shared/logs/build-$REL.log"; exit 1
fi
echo "build ok"
bash "$REPO/deploy/self-host/up.sh" "$REL"
