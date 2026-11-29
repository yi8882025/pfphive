// Server-rendered acceptance against local next dev --webpack. No provider requests.
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const base = process.env.UI_BASE_URL || 'http://localhost:3297';
assert(['127.0.0.1', 'localhost'].includes(new URL(base).hostname));
const report = [];
const canonical = 'https://www.ghostmannequintool.com';
const routes = [
  '/',
  '/about',
  '/ghost-mannequin',
  '/flat-lay',
  '/clothes-color-changer',
  '/ai-fashion-model',
  '/guides/photoroom-ghost-mannequin-alternative',
  '/guides/ghost-mannequin-service-vs-ai',
  '/compare/claid',
];
for (const route of routes) {
  const r = await fetch(base + route + '?analytics=off');
  const html = await r.text();
  assert.equal(r.status, 200, route);
  assert.equal(
    [...html.matchAll(/<h1(?:\s|>)/g)].length,
    1,
    route + ' single H1'
  );
  assert(
    html.includes(
      `rel="canonical" href="${canonical}${route === '/' ? '' : route}"`
    ),
    route + ' canonical'
  );
  if (route === '/compare/claid') {
    const languages = [...html.matchAll(/hrefLang="([^"]+)"/g)].map(
      (m) => m[1]
    );
    assert.deepEqual(languages.sort(), ['en', 'x-default']);
    assert(html.includes('<table'), 'fact comparison table');
  }
  report.push({ route, status: r.status, singleH1: true, canonical: true });
}
for (const locale of ['zh', 'es', 'pt', 'vi', 'ja']) {
  const r = await fetch(`${base}/${locale}/compare/claid?analytics=off`);
  const html = await r.text();
  assert.equal(r.status, 404, locale);
  assert(/noindex/.test(html));
  report.push({ route: `/${locale}/compare/claid`, status: r.status });
}
const xml = await (await fetch(base + '/sitemap.xml')).text();
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.equal(locs.filter((u) => u.includes('/compare/')).length, 1);
assert(locs.includes(canonical + '/compare/claid'));
const small = locs.filter((url) =>
  /^\/(es|pt|vi|ja)(\/|$)/.test(new URL(url).pathname)
);
assert.equal(small.length, 24);
for (const url of small)
  assert(
    /^\/(es|pt|vi|ja)(\/(ghost-mannequin|flat-lay|clothes-color-changer|ai-fashion-model|pricing))?$/.test(
      new URL(url).pathname
    ),
    url
  );
const llms = await fetch(base + '/llms.txt');
assert.equal(llms.status, 200);
const body = await llms.text();
const en = JSON.parse(
  await readFile('src/config/locale/messages/en/pages/index.json', 'utf8')
);
assert(body.includes(en.entity_definition));
const key = await fetch(base + '/f59d3c4f209e19fc59af7cb1c845e912.txt');
assert.equal(key.status, 200);
assert.equal((await key.text()).trim(), 'f59d3c4f209e19fc59af7cb1c845e912');
report.push({
  llms: 200,
  indexnowKey: 200,
  indexnowSubmitted: false,
  sitemapEntries: locs.length,
  smallLocaleUrls: 24,
  comparisonUrls: 1,
  browserLayout: 'not verified: browser unavailable',
});
await mkdir('docs/geo/qa', { recursive: true });
await writeFile(
  'docs/geo/qa/http-report.json',
  JSON.stringify(report, null, 2) + '\n'
);
console.log(`Passed ${report.length} HTTP/SEO checks`);
