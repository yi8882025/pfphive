// Controlled local/staging UI acceptance. No real account, upload, generation or payment.
const { chromium } = require('playwright-core');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const base = process.env.UI_BASE_URL || 'http://localhost:3248';
const out = path.resolve(
  process.env.UI_OUTPUT_DIR || '/private/tmp/ghost-funnel-browser'
);
fs.mkdirSync(out, { recursive: true });
const browserPath =
  process.env.BROWSER_EXECUTABLE ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const report = [];
async function fixture(browser, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    ...options,
  });
  let signed = false;
  const events = [],
    requests = [],
    errors = [],
    gaCaptured = [];
  await context.exposeBinding('__captureGa', (_, args) => {
    gaCaptured.push(args);
  });
  const user = {
    id: 'funnel-controlled',
    name: 'QA',
    email: 'qa@example.invalid',
    emailVerified: true,
    credits: { remainingCredits: 2, canDownload: false },
  };
  await context.route('**/*', async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.hostname === 'www.googletagmanager.com')
      return route.fulfill({
        contentType: 'text/javascript',
        body: `window.__gaRecorded=Array.from(window.dataLayer||[],x=>Array.from(x));window.__gaRecorded.forEach(x=>window.__captureGa(x));window.gtag=function(){const x=Array.from(arguments);window.__gaRecorded.push(x);window.__captureGa(x);};`,
      });
    if (u.origin !== new URL(base).origin) {
      if (req.method() !== 'GET') requests.push({ externalPost: u.hostname });
      return route.abort();
    }
    if (!u.pathname.startsWith('/api/')) return route.continue();
    requests.push({ path: u.pathname, method: req.method() });
    const json = (data) => route.fulfill({ json: data });
    if (u.pathname === '/api/config/get-configs')
      return json({
        code: 0,
        data: {
          google_auth_enabled: 'true',
          google_analytics_id: 'G-FUNNELQA',
          email_auth_enabled: 'false',
        },
      });
    if (u.pathname === '/api/trial-credits') return json({ credits: 2 });
    if (u.pathname.includes('/auth/get-session'))
      return json(
        signed
          ? {
              user,
              session: {
                id: 'controlled',
                userId: user.id,
                token: 'controlled',
                expiresAt: new Date(Date.now() + 3600000).toISOString(),
              },
            }
          : null
      );
    if (u.pathname === '/api/user/get-user-info')
      return json({ code: signed ? 0 : -1, data: signed ? user : null });
    if (u.pathname === '/api/user/get-user-credits')
      return json({ code: 0, data: user.credits });
    if (u.pathname === '/api/auth/sign-in/social') {
      const body = req.postDataJSON();
      assert(body.callbackURL.includes('returnTo='));
      signed = true;
      await context.addCookies([
        {
          name: 'signup_event',
          value: 'controlled-new-account%3Agoogle',
          url: base,
        },
      ]);
      return json({ url: base + body.callbackURL, redirect: true });
    }
    if (u.pathname === '/api/events') {
      events.push(req.postDataJSON());
      return route.fulfill({ status: 204 });
    }
    if (
      u.pathname === '/api/apparel/upload' ||
      u.pathname === '/api/apparel/generate' ||
      u.pathname === '/api/payment/checkout'
    )
      throw new Error(
        'Must not upload, generate or create checkout in this acceptance'
      );
    return json({ code: 0, data: null });
  });
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  return {
    context,
    events,
    requests,
    errors,
    gaCaptured,
    setSigned: (v) => {
      signed = v;
    },
  };
}
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: browserPath,
  });
  try {
    for (const width of [1440, 320, 375, 414, 768]) {
      const f = await fixture(browser, { viewport: { width, height: 1000 } });
      const page = await f.context.newPage();
      await page.goto(base + '/remove-person-from-clothing-photo', {
        waitUntil: 'networkidle',
      });
      await page.locator('[data-worn-workflow-note]').waitFor();
      assert.equal(
        await page
          .getByRole('button', { name: 'Worn', exact: true })
          .getAttribute('aria-pressed'),
        'true'
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 2
        ),
        false,
        'overflow at' + width
      );
      await page
        .locator('input[type=file]')
        .first()
        .setInputFiles('public/examples/m1-standard.jpg');
      await page.locator('img[src^="blob:"]').first().waitFor();
      await page.getByRole('button', { name: 'Linen', exact: true }).click();
      await page
        .getByRole('button', { name: 'Remove the person', exact: true })
        .click();
      const modal = page.getByRole('dialog');
      await modal.waitFor();
      const popupEvent = page.waitForEvent('popup');
      await modal.getByRole('button', { name: /Google/ }).click();
      const popup = await popupEvent;
      await popup.waitForEvent('close').catch(() => {});
      await page
        .locator('[data-draft-notice="restored"]')
        .waitFor({ timeout: 20000 });
      assert.equal(
        new URL(page.url()).pathname,
        '/remove-person-from-clothing-photo'
      );
      assert.equal(
        await page
          .getByRole('button', { name: 'Linen', exact: true })
          .getAttribute('aria-pressed'),
        'true'
      );
      assert.equal(
        await page
          .getByRole('button', { name: 'Worn', exact: true })
          .getAttribute('aria-pressed'),
        'true'
      );
      assert((await page.locator('img[src^="blob:"]').count()) > 0);
      assert(
        !(await f.context.cookies()).some((c) => c.name === 'gmt_internal'),
        'OAuth must not mark customers as internal'
      );
      for (
        let i = 0;
        i < 30 &&
        !f.gaCaptured.some((e) => e[0] === 'event' && e[1] === 'sign_up');
        i++
      )
        await page.waitForTimeout(100);
      assert.equal(
        f.gaCaptured.filter((e) => e[0] === 'event' && e[1] === 'sign_up')
          .length,
        1,
        JSON.stringify(f.gaCaptured)
      );
      await page.screenshot({
        path: path.join(out, 'restored-' + width + '.png'),
        fullPage: false,
      });
      assert.equal(
        f.requests.filter((r) =>
          /apparel\/(upload|generate)|payment\/checkout/.test(r.path || '')
        ).length,
        0
      );
      assert.deepEqual(f.errors, []);
      report.push({
        width,
        photoRestored: true,
        settingsRestored: true,
        returnedToTask: true,
        signupReportedOnce: true,
        noAutomaticGeneration: true,
        errors: f.errors,
      });
      await f.context.close();
    }
    for (const url of [
      '/remove-person-from-clothing-photo?analytics=off',
      '/remove-person-from-clothing-photo?utm_source=plausible-check&utm_medium=qa',
    ]) {
      const f = await fixture(browser);
      const page = await f.context.newPage();
      await page.goto(base + url, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('#google-analytics-live').count(), 0);
      assert.equal(f.events.length, 0);
      assert(
        (await f.context.cookies()).some(
          (c) => c.name === 'gmt_internal' && c.value === '1'
        )
      );
      await page.goto(base + '/flat-lay', { waitUntil: 'networkidle' });
      assert.equal(await page.locator('#google-analytics-live').count(), 0);
      assert.equal(f.events.length, 0);
      report.push({ url, qaExcluded: true, exclusionPersists: true });
      await f.context.close();
    }
    const failedAuth = await fixture(browser);
    const failedPage = await failedAuth.context.newPage();
    await failedAuth.context.route('**/api/auth/sign-in/social', (r) =>
      r.fulfill({
        status: 503,
        json: { message: 'Controlled sign-in unavailable' },
      })
    );
    await failedPage.goto(
      base +
        '/auth-popup?provider=google&returnTo=%2Fremove-person-from-clothing-photo',
      { waitUntil: 'networkidle' }
    );
    await failedPage.locator('p[role=alert]').waitFor();
    assert.equal(
      await failedPage.getByRole('link').getAttribute('href'),
      '/remove-person-from-clothing-photo'
    );
    assert(
      !(await failedAuth.context.cookies()).some(
        (c) => c.name === 'gmt_internal'
      )
    );
    report.push({
      authFailure: true,
      returnToPhoto: true,
      noInternalCookieForCustomers: true,
    });
    await failedAuth.context.close();
    const f = await fixture(browser);
    const page = await f.context.newPage();
    await page.addInitScript(() =>
      Object.defineProperty(window, 'indexedDB', {
        get() {
          throw new Error('blocked storage');
        },
      })
    );
    await page.goto(base + '/remove-person-from-clothing-photo', {
      waitUntil: 'networkidle',
    });
    await page
      .locator('input[type=file]')
      .first()
      .setInputFiles('public/examples/m1-standard.jpg');
    await page.locator('img[src^="blob:"]').first().waitFor();
    await page
      .getByRole('button', { name: 'Remove the person', exact: true })
      .click();
    await page.getByRole('dialog').waitFor();
    assert.equal(
      await page.locator('[data-draft-notice="unavailable"]').count(),
      1
    );
    report.push({
      storageUnavailable: true,
      photoReselectNotice: true,
      signinStillAvailable: true,
    });
    await f.context.close();
  } finally {
    await browser.close();
  }
  fs.writeFileSync(
    path.join(out, 'report.json'),
    JSON.stringify(
      {
        transport:
          'All auth, events and API responses controlled locally; no real account/upload/generation/payment. Google tag mocked; not proof of GA4 ingestion.',
        report,
      },
      null,
      2
    ) + '\n'
  );
  console.log(JSON.stringify(report));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
