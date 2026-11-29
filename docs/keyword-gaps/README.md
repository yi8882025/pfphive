# Keyword gaps — 2026-10-02

Five pages added; Vietnamese hanger page deferred. Search checks establish indexed market wording and intent, **not measured search volume**. No volume or conversion claims were inferred. Queries used public search results on 2026-10-02; original copy was written after checking existing groups.

| Locale / intent       | Query                                                                         | Evidence                                                                                                                                                                                                                                                                                | Decision / slug                                                               |
| --------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| zh / remove-hanger    | 衣架 去除 服装照片; 衣架 消除 商品图                                          | [ClothMotion](https://www.clothmotion.app/zh/ghost-mannequin) describes removing hangers in apparel product photos; [Wearview](https://www.wearview.co/zh/ghost-mannequin) uses 衣架…去除                                                                                               | remove-hanger / 去除服装照片里的衣架                                          |
| es / remove-hanger    | quitar percha foto ropa                                                       | [LumiYing](https://lumiying.com/es/tools/ghost-mannequin-ai) has “Quitar la percha” in a garment photo workflow                                                                                                                                                                         | quitar-percha-foto-ropa                                                       |
| pt-BR / remove-hanger | remover cabide foto manequim invisível                                        | [Photoroom pt-br](https://www.photoroom.com/pt-br/api/ghost-mannequin) explicitly describes remoção de manequins ou cabides                                                                                                                                                             | remover-cabide-foto-roupa                                                     |
| ja / remove-hanger    | ハンガー 消す 写真                                                            | [Kiricom](https://kirikom.net/category/%E7%94%BB%E5%83%8F%E5%8A%A0%E5%B7%A5/) and [Japanese retouching service](https://coconala.com/services/2897357) describe ハンガーを消す for apparel ecommerce images                                                                             | remove-hanger                                                                 |
| pt-BR / flat-to-3d    | flat lay manequim invisível                                                   | [Photta](https://www.photta.app/pt-BR/blog/manequim-invisivel-vs-flat-lay-fotografia-moda-ecommerce) discusses creating ghost images from ordinary flat photos; [VestiAI](https://www.vestiai.com.br/blog/manequim-invisivel-com-ia-como-fazer) explicitly accepts flat lay as an input | flat-lay-para-manequim-invisivel                                              |
| vi / remove-hanger    | xóa móc áo; xóa móc áo ảnh; xóa móc treo ảnh quần áo; loại bỏ móc ảnh quần áo | Results were unrelated hanger products, manuals, laundry or fiction. No relevant apparel-photo wording verified.                                                                                                                                                                        | **Deferred for owner decision / stronger search evidence; no slug invented.** |

New URLs (not live until merge):

- https://www.ghostmannequintool.com/zh/remove-hanger
- https://www.ghostmannequintool.com/es/quitar-percha-foto-ropa
- https://www.ghostmannequintool.com/pt/remover-cabide-foto-roupa
- https://www.ghostmannequintool.com/ja/remove-hanger
- https://www.ghostmannequintool.com/pt/flat-lay-para-manequim-invisivel

All pages embed the ghost tool with hanger/flatlay preset, contain original locale copy, explain optional no-extra-credit references, 45° limitations, visible neck labels and small-text limitations, and white/light-gray backgrounds with no transparency. Existing case assets are reused; no examples modified.

Guide links match tool, max two, using exact-locale MDX availability and title. The guide-link compatibility commit is shared with codex/guides-i18n: review and merge coordination is required; neither PR is merged by this agent. After either merges externally, fetch/rebase latest main before continuing the other PR.

APIMart spending: $0. No generation calls.

Validation:

- `pnpm exec tsc --noEmit -p .`: passed (pnpm 10.33.4; generated MDX source before checking).
- `pnpm build`: passed, Next.js production build. `NEXT_PUBLIC_APP_URL=https://www.ghostmannequintool.com` provided as process environment; no .env file changed.
- Five new routes return 200; each has exactly one H1, local canonical, no meta keywords, title <=36 Latin chars / <=15 CJK chars, description <=142 Latin chars / <=60 CJK chars. Details: verification.json.
- All five appear in locale use-cases hub and footer. remove-hanger alternates include the five supported languages + x-default; Vietnamese deliberately has no page. flat-to-3d has all six + x-default.
- No translated guide links appear on this branch because those MDX files are not merged yet. English fallback is disabled via shared guide commit 5479403. After guide PR is present, up to two matching local guides appear.
- /settings, /my-images and /admin redirect unauthenticated requests to sign-in.
- Chinese and Portuguese screenshots at 1440px and 390px are included. Visual inspection found no clipping. Tool preset selected hanger / flatlay respectively.
- Cross-PR integration test: temporarily copied the guide agent's `how-to-photograph-clothes-for-ghost-mannequin.zh.mdx` and `ghost-mannequin-vs-flat-lay.zh.mdx`, regenerated the MDX source, and requested the Chinese hanger page. Exactly two matching Chinese guide links appeared; both destinations returned HTTP 200. Temporary MDX files were removed and are not part of this PR. Translated guide availability therefore remains a merge dependency, with integration behavior verified.

URL review update: Chinese and Japanese routes now use `/zh/remove-hanger` and `/ja/remove-hanger`, with page JSON contents byte-identical to the reviewed copy. Spanish and Portuguese routes are unchanged. `pnpm exec tsc --noEmit -p .` and `pnpm build` passed again. On the rebuilt local production service, all five remove-hanger locale pages returned HTTP 200 with one H1, their own canonical, identical five-language + x-default hreflang maps, and every alternate destination returned 200. See `url-review-verification.json`. These are local results; the target public URLs become available only after PR merge/deployment.
