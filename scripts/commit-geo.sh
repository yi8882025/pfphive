#!/usr/bin/env bash
# Prepared for the owner: this task's sandbox cannot write the worktree Git index.
# Review the diff first. Local commits only; no push/deploy/network command.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(git branch --show-current)" == 'codex/geo-20261106' ]] || { echo 'Wrong branch'; exit 1; }
git merge-base --is-ancestor 728c803 HEAD
git diff --cached --quiet || { echo 'Existing staged changes: review/unstage them first'; exit 1; }
commit_group() {
  local title="$1"
  shift
  git add -- "$@"
  if ! git diff --cached --quiet; then
    git commit -m "$title" -m 'Co-Authored-By: Codex <noreply@openai.com>'
  fi
}
commit_group 'feat(geo): attribute AI acquisition and prepare crawler measurement' \
  src/shared/lib/acquisition.ts src/shared/lib/signup-analytics.ts \
  src/shared/lib/purchase-analytics.ts src/shared/models/admin-analytics.ts \
  src/core/auth/config.ts src/shared/blocks/dashboard/analytics.tsx \
  src/shared/blocks/common/plausible-conversions.tsx \
  src/shared/blocks/payment/payment-result.tsx src/extensions/analytics/plausible.tsx \
  src/app/api/payment/callback/route.ts \
  src/config/locale/messages/en/admin/analytics.json \
  src/config/locale/messages/zh/admin/analytics.json \
  tests/geo-attribution.test.ts tests/geo-crawler-summary.test.mjs \
  docs/geo/attribution.md docs/geo/crawler-access.conf \
  docs/geo/summarize-crawlers.mjs docs/geo/crawler-logging.md \
  docs/geo/cloudflare-checklist.md docs/geo/indexnow.md

# Required by CLAUDE.md after page text changes; local filesystem/Git reads only.
node scripts/sitemap-lastmod.mjs
page_files=()
for locale in en zh es pt vi ja; do
  for page in index about ghost-mannequin flat-lay clothes-color-changer ai-fashion-model; do
    page_files+=("src/config/locale/messages/$locale/pages/$page.json")
  done
done
commit_group 'feat(geo): clarify product entity and publish sourced English comparisons' \
  "${page_files[@]}" \
  'src/app/[locale]/(landing)/page.tsx' \
  'src/app/[locale]/(landing)/compare/[slug]/page.tsx' \
  content/pages/compare/claid.mdx \
  content/pages/guides/photoroom-ghost-mannequin-alternative.mdx \
  content/pages/guides/ghost-mannequin-service-vs-ai.mdx \
  src/themes/default/pages/home.tsx src/themes/default/pages/tool-page.tsx \
  src/themes/default/pages/recolor-page.tsx src/themes/default/pages/onmodel-page.tsx \
  src/config/guides.ts src/config/sitemap-lastmod.json src/app/sitemap.ts src/proxy.ts \
  src/shared/blocks/common/locale-selector.tsx \
  public/llms.txt scripts/sitemap-lastmod.mjs docs/geo/sources/comparisons.json

commit_group 'docs(geo): prepare listing outreach kit and monthly measurement handoff' \
  docs/listing-kit docs/geo/prompts.md docs/geo/monthly-template.csv \
  docs/geo/new-page-candidates.md docs/geo/qa docs/geo/journal-2026-11-06.md \
  scripts/prepare-listing-kit.ts scripts/verify-geo.cjs scripts/verify-geo-http.mjs \
  scripts/commit-geo.sh .rankup/INDEX.md

git log -3 --format='%h %s%n%b'
git status --short
