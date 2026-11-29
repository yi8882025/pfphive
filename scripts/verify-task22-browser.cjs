// Controlled browser acceptance. Provider transport and images are synthetic.
const { chromium, webkit, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const base = process.env.UI_BASE_URL || 'http://localhost:3222';
const out = path.resolve(process.env.UI_OUTPUT_DIR || 'docs/qa/task22/browser');
fs.mkdirSync(out, { recursive: true });
const profile = {
  id: 'synthetic-task22',
  name: 'Acceptance',
  email: 'acceptance@example.test',
  emailVerified: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  credits: {
    remainingCredits: 2,
    standardAvailable: true,
    standardUnlocked: false,
    standardTrialsRemaining: 1,
  },
};
const report = [];
const fixture =
  process.env.UI_FIXTURE_PATH || path.join(out, 'synthetic-fixture.png');
async function capture(page, target) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(80);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: target, fullPage: true });
}
async function setup(context, credits = profile.credits) {
  credits = { ...credits };
  const captured = { events: [], checkouts: [], errors: [] };
  const page = await context.newPage();
  page.on('pageerror', (e) => captured.errors.push(e.message));
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    const json = (data) =>
      route.fulfill({
        json: data,
        headers: {
          'access-control-allow-origin': base,
          'access-control-allow-credentials': 'true',
        },
      });
    if (url.pathname.includes('/auth/get-session'))
      return json({
        user: profile,
        session: {
          id: 'session-acceptance',
          userId: profile.id,
          token: 'synthetic-local-only',
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        },
      });
    if (url.pathname === '/api/trial-credits') return json({ credits: 2 });
    if (url.pathname === '/api/config/get-configs')
      return json({
        code: 0,
        data: {
          stripe_enabled: 'true',
          stripe_checkout_ready: 'true',
          paypal_enabled: 'true',
          paypal_checkout_ready: 'true',
          waffo_enabled: 'true',
          waffo_checkout_ready: 'true',
          default_payment_provider: 'waffo',
          email_auth_enabled: 'true',
        },
      });
    if (url.pathname === '/api/user/get-user-info')
      return json({ code: 0, data: { ...profile, credits } });
    if (url.pathname === '/api/user/get-user-credits')
      return json({ code: 0, data: credits });
    if (url.pathname === '/api/events') {
      captured.events.push(req.postDataJSON());
      return route.fulfill({ status: 204 });
    }
    if (url.pathname === '/api/apparel/upload')
      return json({ code: 0, data: { key: 'synthetic-upload.jpg' } });
    if (url.pathname === '/api/apparel/generate') {
      credits.remainingCredits = 0;
      credits.standardAvailable = true;
      return json({
        code: 0,
        data: { id: 'synthetic-task', status: 'pending' },
      });
    }
    if (url.pathname === '/api/apparel/query')
      return json({
        code: 0,
        data: {
          id: 'synthetic-task',
          status: 'success',
          url: base + '/task22-fixture.png',
          width: 2048,
          height: 2048,
        },
      });
    if (url.pathname === '/api/payment/checkout') {
      captured.checkouts.push(req.postDataJSON());
      return json({
        code: 0,
        data: { checkoutUrl: 'https://task22-checkout.example.test/session' },
      });
    }
    return json({ code: 0, data: null });
  });
  await page.route('**/task22-fixture.png', (route) =>
    route.fulfill({
      contentType: 'image/png',
      body: fs.readFileSync(fixture),
    })
  );
  await page.route('https://task22-checkout.example.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Synthetic hosted checkout</title><h1>Checkout transport verified</h1>',
    })
  );
  return { page, captured };
}
(async () => {
  if (!fs.existsSync(fixture))
    await sharp({
      create: {
        width: 900,
        height: 900,
        channels: 4,
        background: { r: 128, g: 144, b: 136, alpha: 1 },
      },
    })
      .png()
      .toFile(fixture);
  for (const [name, engine, device] of [
    ['desktop-chrome', chromium, { viewport: { width: 1440, height: 1000 } }],
    ['android-chrome-emulation', chromium, devices['Pixel 7']],
    ['ios-safari-webkit-emulation', webkit, devices['iPhone 13']],
  ]) {
    const browser = await engine.launch({ headless: true });
    try {
      const context = await browser.newContext(device);
      const { page, captured } = await setup(context);
      await page.goto(base + '/pricing', { waitUntil: 'networkidle' });
      await page
        .getByRole('button', { name: 'Buy 10 images', exact: true })
        .waitFor();
      assert.equal(await page.getByRole('tab', { name: /Monthly/ }).count(), 0);
      assert.equal(
        await page
          .getByRole('button', { name: 'Buy 40 images', exact: true })
          .count(),
        1
      );
      assert.equal(
        await page
          .getByRole('button', { name: 'Buy 150 images', exact: true })
          .count(),
        1
      );
      assert((await page.locator('table').innerText()).includes('150'));
      await capture(page, path.join(out, name + '-pricing.png'));
      await page.screenshot({
        path: path.join(out, name + '-pricing-viewport.png'),
      });
      for (const paymentName of ['Stripe', 'PayPal', 'Waffo']) {
        for (const [credits, id, price] of [
          [20, 'credits-20', '$2.99'],
          [80, 'credits-60', '$6.99'],
          [300, 'credits-150', '$14.99'],
        ]) {
          await page.goto(base + '/pricing', { waitUntil: 'networkidle' });
          await page
            .getByRole('button', {
              name: `Buy ${credits / 2} images`,
              exact: true,
            })
            .click();
          const dialog = page.getByRole('dialog');
          await dialog.waitFor();
          const text = await dialog.innerText();
          assert(text.includes(price) && text.includes(String(credits)), text);
          await Promise.all([
            page.waitForURL('https://task22-checkout.example.test/**'),
            dialog
              .getByRole('button', { name: new RegExp(paymentName, 'i') })
              .click(),
          ]);
          assert.equal(captured.checkouts.at(-1).product_id, id);
        }
      }
      assert.equal(captured.checkouts.length, 9);
      assert(captured.checkouts.every((c) => c.metadata.mode === 'standard'));
      await context.close();
      const errors = [...captured.errors];
      assert.deepEqual(errors, []);
      const fresh = await browser.newContext(device);
      const trial = await setup(fresh);
      await trial.page.goto(base + '/ghost-mannequin', {
        waitUntil: 'networkidle',
      });
      assert.equal(
        await trial.page
          .locator('select[aria-label="Processing mode"]')
          .count(),
        0
      );
      assert(!trial.page.url().includes('/pricing'));
      const text = await trial.page.locator('main').innerText();
      assert(!text.includes('not a larger download'));
      await trial.page
        .locator('input[type=file]')
        .first()
        .setInputFiles(fixture);
      const generateLabel = JSON.parse(
        fs.readFileSync(
          'src/config/locale/messages/en/pages/ghost-mannequin.json',
          'utf8'
        )
      ).generate_label;
      await trial.page
        .getByRole('button', { name: generateLabel, exact: true })
        .click();
      const successBuy = trial.page.locator(
        'a[href*="entry=generation_success"]'
      );
      await successBuy.waitFor();
      await successBuy.scrollIntoViewIfNeeded();
      await trial.page.waitForTimeout(300);
      await successBuy.click();
      await trial.page.waitForURL('**/pricing?**');
      assert(
        new URL(trial.page.url()).searchParams.get('entry') ===
          'generation_success'
      );
      await trial.page.getByRole('dialog').waitFor();
      assert(
        trial.captured.events.some(
          (e) =>
            e.kind === 'purchase_entry_clicked' &&
            e.detail.entry === 'generation_success'
        )
      );
      await fresh.close();
      const empty = await browser.newContext(device);
      const shortage = await setup(empty, {
        remainingCredits: 0,
        standardAvailable: true,
        standardUnlocked: false,
      });
      await shortage.page.goto(base + '/ghost-mannequin', {
        waitUntil: 'networkidle',
      });
      await shortage.page
        .locator('input[type=file]')
        .first()
        .setInputFiles(fixture);
      await shortage.page
        .getByRole('button', { name: generateLabel, exact: true })
        .click();
      const shortageBuy = shortage.page
        .getByRole('link', { name: 'Buy 10 images · $2.99', exact: true })
        .first();
      await shortageBuy.waitFor();
      await shortageBuy.scrollIntoViewIfNeeded();
      await shortage.page.waitForTimeout(300);
      await shortageBuy.click();
      await shortage.page.waitForURL('**/pricing?**');
      assert(
        new URL(shortage.page.url()).searchParams.get('entry') ===
          'insufficient_credits'
      );
      assert(
        shortage.captured.events.some(
          (e) => e.kind === 'insufficient_credits_viewed'
        )
      );
      await empty.close();
      report.push({
        name,
        pricing: true,
        threePackCheckouts: true,
        standardOnly: true,
        trialStandard: true,
        successfulResultStarter: true,
        insufficientCreditsStarter: true,
        errors: [],
      });
    } finally {
      await browser.close();
    }
  }
  // Check fresh rendered HTML, not translation files alone.
  const baseline = JSON.parse(
    fs.readFileSync(path.join(out, '../baseline.json'), 'utf8')
  );
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    for (const [route, expected] of Object.entries(baseline)) {
      await page.goto(base + route, { waitUntil: 'domcontentloaded' });
      assert.equal(await page.title(), expected.title, route + ' title');
      assert.equal(
        (await page.locator('h1').innerText()).replace(/\s+/g, ' ').trim(),
        expected.h1.replace(/\s+/g, ' ').trim(),
        route + ' H1'
      );
      assert.equal(
        await page.locator('meta[name="description"]').getAttribute('content'),
        expected.description,
        route + ' description'
      );
    }
    const links = [];
    for (const route of [
      '/ghost-mannequin',
      '/flat-lay',
      '/clothing-photo-editor',
      '/guides/clothing-product-photo-requirements',
      '/guides/clothing-product-photography-cost',
    ]) {
      await page.goto(base + route, { waitUntil: 'domcontentloaded' });
      const anchors = await page
        .locator('main a[href="/remove-hanger-from-photo"]')
        .allTextContents();
      assert(anchors.length > 0, route + ' hanger link');
      links.push({
        source: route,
        target: '/remove-hanger-from-photo',
        anchors,
      });
    }
    fs.writeFileSync(
      path.join(out, 'rendered-links.json'),
      JSON.stringify(links, null, 2)
    );
  } finally {
    await browser.close();
  }
  fs.writeFileSync(
    path.join(out, 'report.json'),
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report, null, 2));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
