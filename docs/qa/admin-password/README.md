# Administrator password login recovery — 2026-10-25

The existing administrator used email/password and was locked out when public authentication was changed to Google-only. Restore the original login mechanism without restoring public email signup or promoting any account.

## Change

- Existing `/sign-in?callbackUrl=%2Fadmin` (including locale prefixes) displays the administrator email/password form. No new page.
- An already signed-in ordinary Google user can submit their separate administrator credentials on that page. An existing authorized administrator continues to redirect normally.
- Dedicated POST `/api/admin/sign-in` accepts only same-origin JSON, bounds request bodies, fixes the downstream auth path and callback, then routes through the installed Better Auth handler. No password reset, custom password verification or hand-built session tokens.
- Only this handler's auth instance enables credentials, with signup disabled. Before creating a session it checks current `admin.access` permissions using existing role status/expiry logic. Normal public email endpoints and Google-only settings remain untouched.
- Original password, signed HttpOnly cookie behavior, existing verification policy, session event hook and password IP limit (5/minute) are reused. The caller cannot select another auth endpoint or an external callback.
- Existing six-language strings and shared login card styles; password managers receive `username` / `current-password`; errors are inline alerts. Browser form never sends credentials to analytics.

## Acceptance

- 20 isolated authentication/security tests passed with synthetic local SQLite accounts: original-password success, normal-session compatibility, wrong/unknown/ordinary/expired/disabled rejection, origin/body validation, callback restriction, cookie rotation throttling, no user/credential/role/credit modification. Existing Google-only and account-link protection tests included.
- TypeScript, formatting and full production build passed. An additional 39 public Google-only UI checks passed across six languages and desktop/Android/iOS emulation.
- 24 browser cases passed: six-language administrator forms, public Google-only forms, and real local password → session → dashboard in desktop Chromium, Android emulation and iOS WebKit emulation. Wrong passwords and valid ordinary accounts were rejected. Fixture passwords and session cookies remain in private temporary files, never committed.
- Formal production user's password has not been entered or reset. Actual administrator login remains for the user to complete personally.

## Evidence and reusable checks

- `tests/admin-password.test.ts` via `node scripts/test-trial-purchase.mjs tests/admin-password.test.ts` (temporary SQLite database only).
- `scripts/verify-admin-password-browser.cjs`: local fixture mode checks real browser/API/database/session flow; remote mode only inspects forms without credential submission.
- Existing 39-case Google-only public UI audit remains available as `scripts/verify-google-only.cjs`.
- Sources: installed Better Auth 1.3.9 sign-in/session hook implementation; [password authentication](https://better-auth.com/docs/authentication/email-password), [database hooks](https://better-auth.com/docs/concepts/database).

## Release

Local implementation and UI checks complete; production deployment pending. No real payment, production password attempt, role grant, or customer balance changes.
