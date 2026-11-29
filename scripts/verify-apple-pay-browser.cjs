// Synthetic browser transport only: never confirms a real card or grants credits.
const { chromium, webkit, devices } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const base = process.env.APPLE_PAY_QA_BASE || 'http://localhost:3223';
const out = process.env.APPLE_PAY_QA_OUT || '/private/tmp/apple-pay-browser';
fs.mkdirSync(out, { recursive: true });
const profile = {
  id: 'apple-wallet-synthetic',
  name: 'Wallet QA',
  email: 'wallet@example.test',
  emailVerified: true,
  credits: { remainingCredits: 0 },
};
(async () => {
  const report = [];
  for (const [device, engine, options] of [
    ['desktop', chromium, { viewport: { width: 1440, height: 1000 } }],
    ['ios', webkit, devices['iPhone 13']],
    ['android', chromium, devices['Pixel 7']],
  ]) {
    const browser = await engine.launch({ headless: true });
    try {
      for (const scenario of [
        'eligible',
        'unsupported',
        'no_wallet',
        'load_error',
      ]) {
        const context = await browser.newContext(options);
        const captured = { sessions: [], errors: [] };
        await context.addInitScript(
          ({ scenario }) => {
            window.__wallet = {
              handlers: {},
              sessions: 0,
              confirmed: 0,
              paymentFailed: 0,
              options: null,
            };
            if (scenario !== 'unsupported')
              Object.defineProperty(window, 'ApplePaySession', {
                value: { canMakePayments: () => true },
                configurable: true,
              });
            else
              Object.defineProperty(window, 'ApplePaySession', {
                value: { canMakePayments: () => false },
                configurable: true,
              });
            window.Stripe = function () {
              return {
                registerAppInfo() {},
                _registerWrapper() {},
                initCheckoutElementsSdk({ clientSecret }) {
                  if (!clientSecret.startsWith('synthetic-'))
                    throw new Error('Unexpected real secret');
                  return {
                    loadActions: async () => ({
                      type: 'success',
                      actions: {
                        confirm: async () => {
                          window.__wallet.confirmed++;
                          return {
                            type: 'error',
                            error: { message: 'Synthetic declined' },
                          };
                        },
                      },
                    }),
                    createExpressCheckoutElement(options) {
                      window.__wallet.options = options;
                      return {
                        on(name, fn) {
                          window.__wallet.handlers[name] = fn;
                          return this;
                        },
                        destroy() {},
                        mount(el) {
                          if (scenario === 'load_error') {
                            window.__wallet.handlers.loaderror?.({});
                            return;
                          }
                          if (scenario === 'eligible') {
                            const b = document.createElement('button');
                            b.textContent = 'Buy with Apple Pay';
                            b.style.cssText =
                              'width:100%;height:48px;background:#111;color:white;border-radius:6px';
                            b.onclick = () =>
                              window.__wallet.handlers.confirm({
                                paymentFailed: () =>
                                  window.__wallet.paymentFailed++,
                              });
                            el.appendChild(b);
                          }
                          window.__wallet.handlers.ready({
                            availablePaymentMethods:
                              scenario === 'eligible'
                                ? { applePay: true }
                                : undefined,
                          });
                        },
                      };
                    },
                  };
                },
              };
            };
          },
          { scenario }
        );
        const page = await context.newPage();
        page.on('pageerror', (e) => captured.errors.push(e.message));
        await page.route('**/api/**', async (route) => {
          const path = new URL(route.request().url()).pathname;
          const json = (data) => route.fulfill({ json: data });
          if (path === '/api/auth/get-session')
            return json({
              user: profile,
              session: {
                id: 'synthetic',
                userId: profile.id,
                token: 'synthetic',
                expiresAt: new Date(Date.now() + 3600000).toISOString(),
              },
            });
          if (path === '/api/config/get-configs')
            return json({
              code: 0,
              data: {
                google_auth_enabled: 'true',
                stripe_enabled: 'true',
                stripe_publishable_key: 'pk_test_synthetic_wallet',
                stripe_checkout_ready: 'true',
                paypal_enabled: 'true',
                paypal_checkout_ready: 'true',
                waffo_enabled: 'true',
                waffo_checkout_ready: 'true',
              },
            });
          if (path === '/api/user/get-user-info')
            return json({ code: 0, data: profile });
          if (path === '/api/user/get-user-credits')
            return json({ code: 0, data: profile.credits });
          if (path === '/api/payment/checkout') {
            captured.sessions.push(route.request().postDataJSON());
            return json({
              code: 0,
              data: {
                clientSecret: 'synthetic-' + captured.sessions.length,
                expiresAt: Math.floor(Date.now() / 1000) + 3600,
              },
            });
          }
          if (path === '/api/events') return route.fulfill({ status: 204 });
          return route.continue();
        });
        const userReady = page.waitForResponse((r) =>
          r.url().includes('/api/user/get-user-info')
        );
        await page.goto(base + '/pricing', { waitUntil: 'domcontentloaded' });
        await userReady;
        await page.waitForFunction(
          () =>
            document.body.innerText.includes('Sign Out') ||
            Object.keys(document.querySelector('button') || {}).some((k) =>
              k.startsWith('__reactProps$')
            )
        );
        await page
          .getByRole('button', { name: 'Buy 10 images', exact: true })
          .click();
        const modal = page.getByRole('dialog');
        await modal.waitFor();
        await modal.getByRole('button', { name: /PayPal/ }).waitFor();
        if (scenario === 'eligible') {
          const apple = modal.getByRole('button', {
            name: 'Buy with Apple Pay',
          });
          await apple.waitFor();
          const initial = captured.sessions.length;
          assert.equal(initial, 1);
          assert.equal(captured.sessions[0].payment_ui, 'apple_pay');
          assert.equal(captured.sessions[0].product_id, 'credits-20');
          const opts = await page.evaluate(() => window.__wallet.options);
          assert.equal(opts.paymentMethods.applePay, 'auto');
          assert.equal(opts.paymentMethods.googlePay, 'never');
          await page.evaluate(() => window.__wallet.handlers.cancel({}));
          assert.equal(
            await modal.getByRole('button', { name: /PayPal/ }).isEnabled(),
            true
          );
          await apple.click();
          await page.waitForFunction(() => window.__wallet.paymentFailed === 1);
          assert.equal(
            await modal.getByRole('button', { name: /PayPal/ }).isEnabled(),
            true
          );
          await page.screenshot({
            path: out + '/' + device + '-eligible.png',
            fullPage: false,
          });
          await page.keyboard.press('Escape');
          await modal.waitFor({ state: 'hidden' });
          await page
            .getByRole('button', { name: 'Buy 10 images', exact: true })
            .click();
          await page
            .getByRole('button', { name: 'Buy with Apple Pay' })
            .waitFor();
          assert.equal(
            captured.sessions.length,
            initial,
            'reopen must reuse session'
          );
        } else {
          if (scenario !== 'unsupported')
            await page.waitForFunction(() => !!window.__wallet.handlers.ready);
          assert.equal(
            await modal
              .getByRole('button', { name: 'Buy with Apple Pay' })
              .count(),
            0
          );
          if (scenario === 'unsupported')
            assert.equal(captured.sessions.length, 0);
        }
        assert.equal(
          await modal.getByRole('button', { name: /PayPal/ }).count(),
          1
        );
        assert.equal(
          await modal.getByRole('button', { name: /Waffo/ }).count(),
          1
        );
        assert.equal(
          await modal.getByRole('button', { name: /Stripe/ }).count(),
          1
        );
        assert.deepEqual(captured.errors, []);
        report.push({
          device,
          scenario,
          passed: true,
          synthetic: true,
          sessionRequests: captured.sessions.length,
        });
        await context.close();
      }
    } finally {
      await browser.close();
    }
  }
  fs.writeFileSync(
    out + '/report.json',
    JSON.stringify(
      { synthetic: true, realWalletOrPaymentTested: false, report },
      null,
      2
    )
  );
  console.log(JSON.stringify({ passed: report.length, out }));
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
