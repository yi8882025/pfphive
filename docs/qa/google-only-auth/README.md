# Google-only authentication — 2026-10-21

User decision: keep only Google login while email sending is not configured. The email/password signup path previously created unverified accounts with no trial credits.

Changes:
- Email authentication requires explicit opt-in on the server and in all four login/signup components; no missing-provider fallback can silently enable email forms.
- Social-provider flags are enforced on the server, including when old credentials remain configured.
- Production EMAIL_AUTH_ENABLED=false and GITHUB_AUTH_ENABLED=false; existing Google configuration retained.
- Six languages consistently explain Google login and a one-image Standard trial (2 credits).
- Existing accounts, sessions, credit balances, orders, subscriptions, prices and payment credentials are unchanged.

Validation before release:
- 82/82 isolated SQLite and actual-auth-handler regression checks passed. Google callback transport is controlled in these tests; real third-party Google credentials are not used. A new verified Google account receives exactly one 2-credit grant, including repeated login and concurrent grant attempts. Disabled or absent email flags reject direct signup/login requests without users, accounts, sessions or cookies.
- TypeScript and full Next.js webpack production compilation passed.
- Core page metadata and hero/H1 unchanged across six languages. Other frozen pages are outside the diff.
- Browser UI checks and release readbacks recorded alongside this document when complete. Mobile checks use Android Chromium and iOS WebKit emulation, not physical devices.

Prior production checkout audit (archived on branch codex/trial-first-purchase at e70e14d): nine pending QA orders, three providers × three packs. Prices $2.99/$6.99/$14.99 and grants 20/80/300 credits (10/40/150 images), validity 365 days. Stripe hosted checkout, official PayPal GET Orders and Waffo hosted checkout/catalog were read back. No payment, capture, refund, generated production image or real paid-credit settlement was performed. QA orders must be excluded from conversion statistics.

Do not claim a fresh real Google identity has completed generation or a real payment has settled based only on controlled callbacks, UI checks or pending orders.

Local browser acceptance: 39 checks passed across desktop Chromium, Android Chromium emulation and iOS WebKit emulation, six locales × login/signup and one purchase-login modal per device. Google is visible, email/password inputs and GitHub are absent, touch targets are at least 44px and no horizontal overflow was observed. See browser/local-report.json and screenshots.
