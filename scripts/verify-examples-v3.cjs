/** Local-only browser acceptance: UI_BASE_URL defaults to localhost:3296.
 * PLAYWRIGHT_CORE_PATH points to an existing Playwright install.
 * Public layout APIs are mocked; no provider, production or payment requests.
 */
const { chromium } = require(
  process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core'
);
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const base = process.env.UI_BASE_URL || 'http://localhost:3296';
assert(
  ['localhost', '127.0.0.1'].includes(new URL(base).hostname),
  'Local preview only'
);
const out = path.resolve('.examples-cache/v3/qa');
fs.mkdirSync(out, { recursive: true });
const report = [];
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROME_PATH ||
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  });
  try {
    const cases = [];
    for (const route of [
      '/examples',
      '/zh/examples',
      '/ghost-mannequin',
      '/zh/ghost-mannequin',
    ])
      for (const width of [320, 390, 768, 1440]) cases.push([route, width]);
    for (const locale of ['es', 'pt', 'vi', 'ja'])
      for (const route of ['examples', 'ghost-mannequin'])
        cases.push([`/${locale}/${route}`, 320]);
    for (const route of ['/', '/zh'])
      for (const width of [320, 1440]) cases.push([route, width]);
    for (const [route, width] of process.env.UI_CASES
      ? JSON.parse(process.env.UI_CASES)
      : cases) {
      const context = await browser.newContext({
        viewport: { width, height: 1000 },
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      const errors = [],
        badResponses = [];
      let blockedMutations = 0;
      const blockedRequests = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('response', (r) => {
        if (
          new URL(r.url()).origin === new URL(base).origin &&
          r.status() >= 400
        )
          badResponses.push({ url: r.url(), status: r.status() });
      });
      await page.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.origin !== new URL(base).origin)
          return r.fulfill({ status: 204 });
        if (!u.pathname.startsWith('/api/')) return r.continue();
        if (u.pathname === '/api/events') return r.fulfill({ status: 204 });
        if (u.pathname === '/api/trial-credits')
          return r.fulfill({ json: { credits: 2 } });
        if (u.pathname.includes('/auth/get-session'))
          return r.fulfill({ json: null });
        if (u.pathname === '/api/config/get-configs')
          return r.fulfill({
            json: { code: 0, data: { google_auth_enabled: 'true' } },
          });
        if (r.request().method() !== 'GET') {
          blockedMutations++;
          blockedRequests.push(u.pathname);
        }
        return r.fulfill({ json: { code: 0, data: null } });
      });
      const response = await page.goto(base + route, {
        waitUntil: 'networkidle',
        timeout: 90000,
      });
      assert.equal(response.status(), 200);
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('h1').count(), 1);
      const overflow = () =>
        page.evaluate(() => ({
          viewport: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
        }));
      assert.equal(
        (await overflow()).overflow,
        false,
        `Initial overflow ${route} ${width}`
      );
      const slug = route === '/' ? 'home' : route.replaceAll('/', '_');
      await page.screenshot({ path: `${out}/${slug}-${width}-top.png` });
      if (route.endsWith('/examples')) {
        assert.equal(await page.locator('[data-example-pair]').count(), 112);
        await page.locator('[data-batch-filter] button').nth(1).click();
        assert.equal(await page.locator('[data-example-pair]').count(), 8);
        assert.equal(await page.locator('#same-garment-heading').count(), 0);
      }
      const group = route.endsWith('/examples')
        ? page.locator('[data-example-pair]').first()
        : page.locator('[data-new-examples]');
      await group.scrollIntoViewIfNeeded();
      const images = route.endsWith('/examples')
        ? page.locator('[data-example-pair] img')
        : group.locator('img');
      for (const img of await images.all())
        await img.evaluate(async (el) => {
          el.loading = 'eager';
          await el.decode();
        });
      assert.equal(
        (await overflow()).overflow,
        false,
        `Case overflow ${route} ${width}`
      );
      await page.locator('[data-example-pair="V1"]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${out}/${slug}-${width}-cases.png` });
      if (route.endsWith('/examples')) {
        await page.screenshot({
          path: `${out}/${slug}-${width}-v3-full.png`,
          fullPage: true,
        });
        const opener = page.locator('[data-example-pair="V1"]').locator('..');
        await opener.click();
        await page.getByRole('dialog').waitFor();
        await page
          .getByRole('dialog')
          .locator('img')
          .evaluate((el) => el.decode());
        assert.equal((await overflow()).overflow, false);
        assert(
          await page
            .getByRole('dialog')
            .locator('#example-viewer-description')
            .innerText()
        );
        await page.screenshot({ path: `${out}/${slug}-${width}-viewer.png` });
        await page.keyboard.press('Escape');
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        await page.waitForFunction(
          (el) => el === document.activeElement,
          await opener.elementHandle(),
          { timeout: 3000 }
        );
        assert.equal(
          await opener.evaluate((el) => el === document.activeElement),
          true,
          'Focus restored'
        );
        await page.locator('[data-batch-filter] button').nth(2).click();
        assert.equal(await page.locator('[data-example-pair]').count(), 104);
        await page.locator('[data-batch-filter] button').nth(1).click();
        await page.locator('[data-example-pair="V7"]').scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${out}/${slug}-${width}-lace.png` });
      }
      assert.deepEqual(errors, [], `${route} ${width} browser errors`);
      assert.deepEqual(badResponses, []);
      assert(
        blockedRequests.every((p) => p === '/api/phone-transfer'),
        JSON.stringify(blockedRequests)
      );
      report.push({
        route,
        width,
        status: response.status(),
        ...(await overflow()),
        errors,
        badResponses,
        blockedMutations,
        blockedRequests,
        images: await images.count(),
      });
      fs.writeFileSync(
        'docs/examples/v3/browser-report.json',
        JSON.stringify(report, null, 2) + '\n'
      );
      console.log(JSON.stringify(report.at(-1)));
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
