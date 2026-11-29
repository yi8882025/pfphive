const { chromium, webkit, devices } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.AUTH_QA_BASE || 'http://localhost:3223';
const out = process.env.AUTH_QA_OUT || '/private/tmp/google-only-ui';
fs.mkdirSync(out, { recursive: true });
(async () => {
  const results = [];
  for (const [name, engine, opts] of [
    ['desktop', chromium, { viewport: { width: 1440, height: 1000 } }],
    ['android', chromium, devices['Pixel 7']],
    ['ios', webkit, devices['iPhone 13']],
  ]) {
    const browser = await engine.launch({ headless: true });
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    for (const locale of ['en', 'zh', 'es', 'pt', 'ja', 'vi'])
      for (const route of ['sign-in', 'sign-up']) {
        const path = (locale === 'en' ? '' : '/' + locale) + '/' + route;
        await page.goto(base + path, { waitUntil: 'domcontentloaded' });
        const google = page.getByRole('button', { name: /Google/ });
        await google.waitFor({ state: 'visible' });
        assert.equal(
          await page.locator('input[type=email], input[type=password]').count(),
          0,
          path
        );
        assert.equal(
          await page.getByRole('button', { name: /GitHub/ }).count(),
          0,
          path
        );
        const r = await google.boundingBox();
        assert(r.height >= 44);
        assert(r.x >= 0 && r.x + r.width <= opts.viewport.width + 1);
        assert((await page.getByText(/1.*Standard|Standard.*1/).count()) > 0);
        results.push({
          device: name,
          path,
          googleOnly: true,
          noOverflow: await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth
          ),
        });
        if (locale === 'en')
          await page.screenshot({
            path: out + '/' + name + '-' + route + '.png',
            fullPage: true,
          });
      }
    await page.goto(base + '/pricing', { waitUntil: 'domcontentloaded' });
    const buttonNames = await page.getByRole('button').allTextContents();
    const buy = page.getByRole('button', { name: /Buy 10 images/i }).first();
    if (await buy.count()) {
      await buy.click();
      const modal = page.getByRole(name === 'desktop' ? 'dialog' : 'dialog');
      await modal.waitFor({ state: 'visible' });
      await modal
        .getByRole('button', { name: /Google/ })
        .waitFor({ state: 'visible' });
      assert.equal(
        await modal.locator('input[type=email],input[type=password]').count(),
        0
      );
      results.push({ device: name, pricingModalGoogleOnly: true });
      await page.screenshot({
        path: out + '/' + name + '-pricing-modal.png',
        fullPage: true,
      });
    } else
      throw new Error(
        'Missing purchase button: ' + JSON.stringify(buttonNames)
      );
    await browser.close();
  }
  fs.writeFileSync(
    out + '/report.json',
    JSON.stringify({ base, results }, null, 2)
  );
  console.log(JSON.stringify({ checks: results.length, out }));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
