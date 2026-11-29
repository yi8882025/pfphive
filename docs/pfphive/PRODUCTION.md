# PFPHive image production & review

How a batch gets from the generator onto the site (spec §5).

## 1. Prepare a batch folder

    work/batches/<batch-id>/
      manifest.json
      001.png, 002.png, …

Batch id: `YYYY-MM-DD-<letter>`, e.g. `2026-11-25-a`. The manifest format is documented at the
top of `scripts/pfp-import.ts`. Tags must come from the fixed vocabulary in
`src/shared/models/pfp.ts` (`TAG_VOCAB`); unknown tags are reported and skipped.
Give each image one tag per dimension where it applies (style, gender, mood, color, subject,
platform). Matching pairs use gender `couple` and a shared `set` with `"kind": "matching"`.

## 1b. Generate with a hard budget

    npx tsx scripts/pfp-produce.ts work/batches/<id>/plan.json --limit 3   # measure real cost first
    npx tsx scripts/pfp-produce.ts work/batches/<id>/plan.json             # rest; resumable

`plan.json` = { batch, model, budgetUsd, suffix: { pfp, banner }, items: [{ type, prompt, tags, alt }] }.
Spend is measured from the APIMart balance; a new image starts only if it still fits `budgetUsd`.
Progress lives in `state.json` (re-running skips finished items); it writes `manifest.json` for step 2.
Measured 2026-11-24: gpt-image-2.5-ext, 1K, $0.0085 per image (50-image batch ≈ $0.43).

## 2. Import (status = review, nothing is published)

    export DATABASE_PROVIDER=sqlite DATABASE_URL=file:./work/pfphive.db
    npx tsx scripts/pfp-import.ts work/batches/<id>/manifest.json --dry-run   # check first
    npx tsx scripts/pfp-import.ts work/batches/<id>/manifest.json

Files are converted to WebP (pfp/icon 1024², banner 1360×544, attention crop), named
`<subject>-<style>-<mood>-<color>-<id>.webp` in `public/pfp/`, and get a main color + 3-color
palette.

## 3. Review at /admin/pfp-review

Keys: arrows move · A approve · R reject (then 1–8 for the reason) · X / Space select ·
Shift+A approve selected · U back to review. The right panel shows 128 / 80 / 40 / 32 px circles
for the "readable at 128px" gate, plus the tag editor and alt text.

Stop rule: if a batch's pass rate is below 60% (shown in red after 20 decisions), stop, fix the
prompt, and do not add volume.

## 4. What the site shows

Gallery pages read published images through `PAGE_MATCH` (`src/shared/pfp/page-tags.ts`): a page
shows the images that carry all of its tags. A page with no published images yet falls back to
the sample art. Pages revalidate every 5 minutes; review actions revalidate immediately.

## Local admin

`work/admin-account.json` (ignored by git) holds a local super_admin login. Recreate it with
`scripts/pfp-create-admin.ts` and then `scripts/init-rbac.ts --admin-email=…`. Sign in through
`POST /api/admin/sign-in`; public email sign-up stays disabled.
