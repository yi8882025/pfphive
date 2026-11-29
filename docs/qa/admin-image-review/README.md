# Private administrator image review acceptance - 2026-10-18

User authorized production release after desktop/mobile acceptance, with review-use disclosure only in the privacy policy. Generation forms must not display an administrator-review notice.

## Scope and isolation

Initial base: current production f85773fe854351b5051b507a0031f70187fd7e94. Dedicated checkout and branches; original workspace changes are not staged or released.

Super administrators with task-read permission can expand original, generated and reference images in generation logs. Every image request rechecks authorization, deleted state and owner-specific storage paths. The proxy streams pixels with private/no-store headers, never storage URLs. Audit events contain only viewer/task IDs and image type. Existing image retention, generation, payment, credit and deletion behavior are unchanged. Historical files work while still retained. Uploads without generation tasks are not listed.

Current production user-detail links, all four existing tool records and policy disclosures are retained. Six privacy-policy translations describe internal quality analysis. Generation forms contain no review notice. The regular privacy badge says photos are stored privately and are not publicly displayed. No notification email was sent.

## Acceptance

- Final production webpack build and TypeScript pass.
- Twelve isolated image-access checks pass.
- Actual application sign-in, SQLite fixture database and locally signed storage flow tested end to end without authentication bypass.
- 1440, 768, 390 and 320 px: images load, desktop comparison/mobile stacking, no overflow, original-image popup, failed/expired/deleted states and zero page JS errors.
- Ordinary and non-super administrators receive 403; anonymous requests receive 401. English and Chinese administrator UI pass.
- Ten desktop/mobile checks across four existing tools and the Chinese tool page confirm no administrator-review notice on generation forms.
- Existing log SQL/time/ledger/margin regression passes after adding a missing current postprocessor export to its temporary test mock only. That unrelated fixture adaptation is not shipped.
- Images in screenshots are labeled QA shapes, not customer images or product-generation claims. No customer data, real credits or paid AI calls were used for local acceptance.

Evidence: [desktop](admin-1440.png), [mobile](admin-390.png), [generation UI](tool-mobile.png), [administrator checks](browser-results.json), [public page checks](public-results.json).

## Release status

PR #83 merged as b57be73, but its still-building production deployment dpl_ASDL8WyqnV6hqzCtusQggfGHg8Cu was successfully CANCELED after the user's updated front-end copy requirement. The public domain remained on f85773f. A follow-up correction removes notices and unused translations, keeps accurate privacy-badge wording, and updates this evidence. The next production deployment and real authenticated acceptance will be recorded after completion. No customer images, email addresses, session credentials or signed storage URLs will be stored in that evidence.
