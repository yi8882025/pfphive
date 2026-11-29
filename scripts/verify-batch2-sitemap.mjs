import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const base = 'http://localhost:3314';
// The sitemap generator and every URL-producing config remain byte-identical.
const dependencies = [
  'src/app/sitemap.ts',
  'src/config/guides.ts',
  'src/shared/lib/guides.ts',
  'src/config/keyword-pages.ts',
  'src/config/locale/index.ts',
  'src/shared/lib/seo.ts',
  'src/config/clothing-help.json',
];
for (const file of dependencies) {
  const old = execFileSync('git', ['show', `6e88a9b:${file}`]);
  const current = await import('node:fs/promises').then((fs) =>
    fs.readFile(file)
  );
  assert.deepEqual(current, old, `${file} URL set input changed`);
}
const response = await fetch(`${base}/sitemap.xml`);
assert.equal(response.status, 200);
const xml = await response.text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.ok(urls.length > 30);
assert.equal(new Set(urls).size, urls.length);
assert.ok(!urls.some((u) => /\/(forgot-password|reset-password)/.test(u)));
let cursor = 0;
const results = [];
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (cursor < urls.length) {
      const url = urls[cursor++];
      const path = new URL(url).pathname;
      try {
        const r = await fetch(base + path, { redirect: 'manual' });
        const html = await r.text();
        results.push({
          path,
          status: r.status,
          bytes: Buffer.byteLength(html),
          rscBytes: [
            ...html.matchAll(
              /<script[^>]*>(self\.__next_f\.push[\s\S]*?)<\/script>/g
            ),
          ].reduce((n, m) => n + Buffer.byteLength(m[1]), 0),
          cache: r.headers.get('cache-control'),
        });
      } catch (e) {
        results.push({ path, error: String(e) });
      }
    }
  })
);
const auth = [];
for (const locale of ['', '/zh', '/es', '/pt', '/vi', '/ja'])
  for (const route of ['/forgot-password', '/reset-password']) {
    const r = await fetch(base + locale + route);
    const html = await r.text();
    assert.equal(r.status, 200);
    assert.match(html, /<meta name="robots" content="[^"]*noindex/);
    assert.match(r.headers.get('cache-control') || '', /no-store/);
    assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
    auth.push({
      path: locale + route,
      status: r.status,
      noindex: true,
      cache: r.headers.get('cache-control'),
    });
  }
const data = {
  sitemapCount: urls.length,
  urlSetUnchanged: true,
  evidence:
    'URL generator and all URL-producing inputs equal base 6e88a9b; local production sitemap fetched and every loc crawled',
  failures: results.filter((r) => r.status !== 200),
  pages: results.sort((a, b) => a.path.localeCompare(b.path)),
  auth,
};
await writeFile(
  'docs/site-upgrade/batch2-shots/sitemap-crawl.json',
  JSON.stringify(data, null, 2) + '\n'
);
console.log(
  JSON.stringify({ count: urls.length, failures: data.failures, auth }, null, 2)
);
assert.equal(data.failures.length, 0);
