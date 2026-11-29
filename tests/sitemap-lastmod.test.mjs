import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  contentDependencies,
  staleEntries,
} from '../scripts/sitemap-lastmod.mjs';

test('tool and keyword dates include shared visible facts and native example copy', () => {
  const deps = contentDependencies('/remove-hanger', 'ja', 'native.json', true);
  assert(deps.includes('native.json'));
  assert(deps.includes('src/config/locale/messages/ja/apparel.json'));
  assert(deps.includes('src/config/apparel-copy-facts.ts'));
  assert(deps.includes('src/shared/lib/trial-policy.ts'));
  assert(deps.includes('src/themes/default/pages/keyword-page.tsx'));
});
test('legal, contact and guide dates do not change for unrelated tool revisions', () => {
  for (const path of [
    '/privacy-policy',
    '/contact',
    '/guides/how-to-shoot-clothing-flat-lay',
  ])
    assert.deepEqual(contentDependencies(path, 'pt', 'content.mdx'), [
      'content.mdx',
    ]);
});
test('guard catches stale or missing dates but tolerates same-day precommit times', () => {
  const expected = {
    'en:/a': '2026-10-28T14:00:00Z',
    'ja:/a': '2026-10-28T14:00:00Z',
    'pt:/a': '2026-10-28T14:00:00Z',
  };
  assert.deepEqual(
    staleEntries(expected, {
      'en:/a': '2026-10-28T12:00:00Z',
      'ja:/a': '2026-10-20T12:00:00Z',
    }),
    ['ja:/a', 'pt:/a']
  );
});

test('numeric dependencies ignore unrelated rate limits and English marketing edits', async () => {
  const { factSignature } = await import('../scripts/sitemap-lastmod.mjs');
  const { readFileSync } = await import('node:fs');
  const apparel = readFileSync('src/config/apparel.ts', 'utf8');
  assert.equal(
    factSignature('src/config/apparel.ts', apparel),
    factSignature(
      'src/config/apparel.ts',
      apparel.replace('paidMaxGenerations: 200', 'paidMaxGenerations: 300')
    )
  );
  assert.notEqual(
    factSignature('src/config/apparel.ts', apparel),
    factSignature(
      'src/config/apparel.ts',
      apparel.replace('creditsPerImage: 2', 'creditsPerImage: 3')
    )
  );
  const pricing = JSON.parse(
    readFileSync('src/config/locale/messages/en/pages/pricing.json', 'utf8')
  );
  const before = factSignature(
    'en/pages/pricing.json',
    JSON.stringify(pricing)
  );
  pricing.h1 = 'Other heading';
  assert.equal(
    before,
    factSignature('en/pages/pricing.json', JSON.stringify(pricing))
  );
  pricing.page.sections.pricing.items[1].amount += 1;
  assert.notEqual(
    before,
    factSignature('en/pages/pricing.json', JSON.stringify(pricing))
  );
});
