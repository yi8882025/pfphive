# Apple Pay — 2026-10-21

User request: detect eligible environments and show a usable Apple Pay button for Apple phone users. Existing prices, grants, channels, Google-only authentication, sessions, subscriptions and core-page metadata remain unchanged.

The authenticated payment selector now mounts Stripe's official Express Checkout Element above the existing provider choices. Discovery requires a secure context plus native Apple Pay capability, or an iOS-browser fallback when the native API is absent. Stripe's `ready.availablePaymentMethods.applePay` is the final display decision; `applePay: auto` is used. Android and unsupported desktops do not load the external SDK or create a wallet order. Missing wallets and SDK failures hide the element and leave the existing choices available. Cancellation/decline restore the controls; repeat opening of the same pack reuses the session in memory.

Backend: only Stripe one-time purchases accept `payment_ui: apple_pay`. Prices and credit quantities remain server-controlled, identity/metadata remain authenticated, and signed server reconciliation grants credits. Native sessions use `ui_mode: elements` and `return_url`, without incompatible hosted success/cancel parameters. Client secrets are returned to their signed-in owner with `Cache-Control: no-store`, never in URLs or analytics. Existing hosted checkout remains the default.

Merchant setup: official live dashboard for acct_1USJboJiEmhsoxnD, www.ghostmannequintool.com registered as pmd_1USt2eJiEmhsoxnD8wfUKrMK. Reloaded row data confirms enabled=true and Apple Pay active. Dedicated sandbox domain pmd_1USsxQR2D23Xpi4FxqVszAMU also active. No payment details, identity or bank settings changed.

Official references:
- https://docs.stripe.com/elements/express-checkout-element/accept-a-payment?payment-ui=embedded-components
- https://docs.stripe.com/payments/payment-methods/pmd-registration

Verification: final results and release readbacks are saved alongside this file. Actual Stripe sandbox Elements sessions for USD2.99/6.99/14.99 returned the correct amounts and client secrets; no sandbox payment was confirmed. The preview docs advertise optional permissions not supported by the account API; those fields were rejected in sandbox before creating sessions and removed, retaining the established amount-validation protections. No API/SDK version changes were required.

All wallet UI scenarios use controlled SDK transport; they establish component behavior, not a real iPhone Wallet authorization. Real native-wallet confirmation and paid-credit settlement require an eligible device and a cardholder, and have not been performed. No real purchase, refund, transfer or manual balance grant is authorized by this test.

Pre-release results: 86/86 isolated auth/payment/credits regressions, TypeScript and final production build passed. Final controlled browser run passed all12 cases across desktop Chromium, iOS WebKit and Android Chromium. Eligible cases verify native-only options, cancel/decline recovery and session reuse; negative cases verify hiding and retained PayPal/Waffo/Stripe choices. Screenshot is synthetic SDK transport, not a real Apple Wallet screenshot. No core page content or metadata files changed.
