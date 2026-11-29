// Real page/components with controlled API responses. No login, generation or payment writes.
const { chromium, webkit, devices } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.UI_BASE_URL || 'http://localhost:3238';
const out = path.resolve(
  process.env.UI_OUTPUT_DIR || 'docs/qa/paid-generation-rate/browser'
);
fs.mkdirSync(out, { recursive: true });
const report = [];
const formats = [
  ['desktop', chromium, { viewport: { width: 1440, height: 1000 } }, 'en'],
  ['android', chromium, devices['Pixel 7'], 'en'],
  ['ios', webkit, devices['iPhone 13'], 'zh'],
  ...['en', 'es', 'pt', 'ja', 'vi', 'zh'].map((locale) => [
    `narrow-${locale}`,
    chromium,
    { viewport: { width: 320, height: 850 }, isMobile: true, hasTouch: true },
    locale,
  ]),
];
(async () => {
  for (const [name, engine, options, locale] of formats) {
    const browser = await engine.launch({ headless: true });
    try {
      for (const mode of ['single', 'batch']) {
        const context = await browser.newContext(options);
        const page = await context.newPage();
        const copy = JSON.parse(
          fs.readFileSync(`src/config/locale/messages/${locale}/apparel.json`)
        ).tool;
        const content = JSON.parse(
          fs.readFileSync(
            `src/config/locale/messages/${locale}/pages/ghost-mannequin.json`
          )
        );
        const profile = {
          id: 'rate-controlled',
          name: 'QA',
          email: 'qa@example.test',
          emailVerified: true,
          credits: { remainingCredits: 300, canDownload: true },
        };
        let state = 'limit',
          submissions = 0,
          uploads = 0;
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.route('**/api/**', async (route) => {
          const p = new URL(route.request().url()).pathname;
          const json = (data) => route.fulfill({ json: data });
          if (p.includes('/auth/get-session'))
            return json({
              user: profile,
              session: {
                id: 'fixture',
                userId: profile.id,
                token: 'fixture',
                expiresAt: new Date(Date.now() + 3600000).toISOString(),
              },
            });
          if (p === '/api/user/get-user-info')
            return json({ code: 0, data: profile });
          if (p === '/api/user/get-user-credits')
            return json({ code: 0, data: profile.credits });
          if (p === '/api/config/get-configs')
            return json({ code: 0, data: { google_auth_enabled: 'true' } });
          if (p === '/api/trial-credits') return json({ credits: 2 });
          if (p === '/api/events') return route.fulfill({ status: 204 });
          if (p === '/api/apparel/upload') {
            uploads++;
            return json({
              code: 0,
              data: { key: 'apparel/rate-controlled/input/aaaa.jpg' },
            });
          }
          if (
            ['/api/apparel/batch-reserve', '/api/apparel/generate'].includes(p)
          ) {
            submissions++;
            if (state === 'limit')
              return route.fulfill({
                status: 429,
                headers: { 'Retry-After': '4' },
                json: {
                  code: -1,
                  message: 'rate_limited',
                  data: {
                    limit: 200,
                    windowMinutes: 10,
                    requested: mode === 'batch' ? 2 : 1,
                    remaining: 0,
                    retryAfterSeconds: 4,
                  },
                },
              });
            if (state === 'unavailable')
              return route.fulfill({
                status: 503,
                json: { code: -1, message: 'generation_unavailable' },
              });
            if (state === 'credits')
              return json({ code: -1, message: 'insufficient_credits' });
            return route.fulfill({ status: 502, body: 'Bad Gateway' });
          }
          if (p.includes('/payment/')) throw Error('Payment request forbidden');
          return json({ code: 0, data: null });
        });
        const response = await page.goto(
          `${base}${locale === 'en' ? '' : '/' + locale}/ghost-mannequin`,
          { waitUntil: 'networkidle' }
        );
        assert.equal(response.status(), 200);
        if (mode === 'batch')
          await page.getByText(copy.batch.batch_title, { exact: true }).click();
        await page
          .locator('input[type=file]')
          .first()
          .setInputFiles(
            mode === 'batch'
              ? [
                  'public/examples/m1-standard.jpg',
                  'public/examples/m1-standard.jpg',
                ]
              : 'public/examples/m1-standard.jpg'
          );
        const button = page.getByRole('button', {
          name: mode === 'batch' ? copy.batch.start : content.generate_label,
          exact: true,
        });
        await button.waitFor();
        await page.clock.install();
        await button.click();
        await page.getByRole('timer').waitFor();
        assert.equal(await button.isDisabled(), true);
        assert.equal(submissions, 1);
        assert(
          (await page.locator('p[role=alert]').innerText()).includes('200')
        );
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth + 2
          ),
          false
        );
        await page.locator('p[role=alert]').scrollIntoViewIfNeeded();
        await page.screenshot({
          path: path.join(out, `${name}-${mode}-waiting.png`),
        });
        await page.clock.fastForward(6000);
        await page
          .getByText(copy.errors.rate_limit_ready, { exact: true })
          .waitFor();
        assert.equal(await button.isDisabled(), false);
        assert.equal(submissions, 1, 'Countdown must not automatically submit');
        state = 'unavailable';
        await button.click();
        await page
          .getByText(copy.errors.generation_unavailable, { exact: true })
          .waitFor();
        assert.equal(await page.getByRole('timer').count(), 0);
        assert.equal(await button.isDisabled(), false);
        await page.locator('p[role=alert]').scrollIntoViewIfNeeded();
        await page.screenshot({
          path: path.join(out, `${name}-${mode}-unavailable.png`),
        });
        state = 'gateway';
        await button.click();
        await page.getByText(copy.errors.generic, { exact: true }).waitFor();
        assert.equal(await page.getByRole('timer').count(), 0);
        assert.equal(submissions, 3);
        if (mode === 'batch') {
          state = 'credits';
          await button.click();
          await page
            .getByText(copy.batch.insufficient, { exact: true })
            .waitFor();
          assert.equal(await page.getByRole('timer').count(), 0);
          assert.equal(submissions, 4);
        }
        if (mode === 'batch')
          assert.equal(
            uploads,
            0,
            'Rejected reservation must not upload files'
          );
        assert.deepEqual(errors, []);
        report.push({
          name,
          locale,
          mode,
          countdown: true,
          retryEnabled: true,
          noAutoRetry: true,
          serviceErrorDistinct: true,
          gatewayErrorDistinct: true,
          staleBalanceRejected: mode === 'batch',
          overflow: false,
          submissions,
          errors,
        });
        fs.writeFileSync(
          path.join(out, 'report.json'),
          JSON.stringify(
            { base, transport: 'controlled API; no production writes', report },
            null,
            2
          ) + '\n'
        );
        console.log('PASS', name, mode);
        await context.close();
      }
    } finally {
      await browser.close();
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
