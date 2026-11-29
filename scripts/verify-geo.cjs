/** Local preview only. No login, provider calls, payment or production requests. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(
  process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core'
);
const base = process.env.UI_BASE_URL || 'http://localhost:3297';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = 'docs/geo/qa';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROME_PATH ||
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  });
  const report = [];
  try {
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
    for (const width of [390, 1440]) {
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
        reducedMotion: 'reduce',
      });
      await context.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== new URL(base).origin) return route.abort();
        if (url.pathname.startsWith('/api/')) {
          if (url.pathname === '/api/config/get-configs')
            return route.fulfill({ json: { code: 0, data: {} } });
          return route.fulfill({ json: { code: 0, data: null } });
        }
        return route.continue();
      });
      const page = await context.newPage();
      for (const route of routes) {
        const response = await page.goto(base + route + '?analytics=off', {
          waitUntil: 'networkidle',
          timeout: 120000,
        });
        assert.equal(response.status(), 200, route);
        assert.equal(await page.locator('h1').count(), 1, route + ' single H1');
        assert.equal(
          await page.locator('link[rel="canonical"]').getAttribute('href'),
          'https://www.ghostmannequintool.com' + (route === '/' ? '' : route),
          route + ' canonical'
        );
        const geometry = await page.evaluate(() => ({
          width: innerWidth,
          scroll: document.documentElement.scrollWidth,
        }));
        assert(
          geometry.scroll <= width + 1,
          route + ' horizontal overflow ' + JSON.stringify(geometry)
        );
        if (route === '/compare/claid') {
          const languages = await page
            .locator('link[rel="alternate"][hreflang]')
            .evaluateAll((nodes) =>
              nodes.map((n) => n.getAttribute('hreflang'))
            );
          assert.deepEqual(languages.sort(), ['en', 'x-default']);
        }
        if (['/compare/claid', '/ghost-mannequin'].includes(route))
          await page.screenshot({
            path: path.join(
              out,
              `${route.slice(1).replaceAll('/', '-')}-${width}.png`
            ),
            fullPage: route === '/compare/claid',
          });
        report.push({
          route,
          width,
          status: response.status(),
          h1: 1,
          canonical: true,
          noHorizontalOverflow: true,
        });
      }
      await context.close();
    }
    const context = await browser.newContext();
    const page = await context.newPage();
    for (const locale of ['zh', 'es', 'pt', 'vi', 'ja']) {
      const res = await page.goto(
        `${base}/${locale}/compare/claid?analytics=off`,
        { timeout: 120000 }
      );
      assert.equal(res.status(), 404, locale + ' should 404');
      report.push({ route: `/${locale}/compare/claid`, status: 404 });
    }
    await context.close();
    const sitemap = await (await fetch(base + '/sitemap.xml')).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert(locs.includes('https://www.ghostmannequintool.com/compare/claid'));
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
    assert((await llms.text()).includes('/compare/claid'));
    const key = fs
      .readFileSync('public/f59d3c4f209e19fc59af7cb1c845e912.txt', 'utf8')
      .trim();
    assert.equal(key, 'f59d3c4f209e19fc59af7cb1c845e912');
    report.push({
      llms: 200,
      indexnowKey: 'local match; no submission',
      sitemapEntries: locs.length,
      smallLocaleUrls: small.length,
    });
    fs.writeFileSync(
      out + '/report.json',
      JSON.stringify(report, null, 2) + '\n'
    );
    console.log(`Passed ${report.length} GEO preview checks`);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
