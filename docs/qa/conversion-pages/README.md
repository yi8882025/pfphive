# Conversion page improvements — 2026-10-24

Scope: five approved improvements on the existing home, ghost-mannequin, flat-lay, clothing-photo-editor and pricing pages; shared result purchase explanation applies to existing tool results. The examples page, original demo/video assets, core Title/H1/descriptions, amounts/quantities/expiry, payment code/providers and account entitlements remain unchanged. No other task's workspace changes are included.

Changes: a return-to-upload action keeps the currently selected file; three seller benefits; close-up inspection of our existing G10/M1/D17G samples with original/result switching; generated per-Standard unit prices from the unchanged catalog; purchase questions first in visible FAQ and FAQ structured data; a clear existing-image unlock explanation next to the result actions. Six existing languages updated. New details explicitly identify AI-generated sample garments.

User additionally requested copied competitor cases/comments, then self-written testimonials. We did not present another product's results or fabricated people/reviews as our own. The page uses our own existing example assets and brand-authored benefits. No customer quotes, portraits, ratings or endorsement claims were added.

Local verification:
- TypeScript and full Next.js production build passed.
- 25 browser page cases passed: desktop Chromium, Android emulation, 320 px narrow screen, tablet 768 px and iOS WebKit emulation across five routes. Detail modal/original switch, Escape, upload preservation and no overflow; original three pack provider buttons visible without checkout submission.
- 14 language/width cases passed: six languages at 375 px on tool/pricing, plus 414 px tool/pricing.
- Nine controlled trial/single-paid/pack-paid desktop/Android/iOS states passed with the existing single PayPal and three pack choices. These are mocked transports; no live generation, order, payment or refund occurred.
- Source comparisons freeze metadata across all six home/tool locales and the English editor; unchanged full pricing catalog, case assets, example pair/video/hero behavior. Runtime baseline.json records five current official core pages.

Browser screenshots and reports are under browser/, locales/ and trial-browser/. Static metadata evidence is static-report.json. The research reference is research-reference.md. Production release and official public/browser results will be appended after publication. Mobile checks are emulation, not physical iPhone/Android hardware.
