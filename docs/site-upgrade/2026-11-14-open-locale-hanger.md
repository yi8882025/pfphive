# 三个小语种去衣架页放开收录 · 2026-11-14

仅完成本地修改和生产构建验收，未 commit、push、部署、SSH、IndexNow 或调用付费接口。基线 `2eba989`，分支 `codex/open-locale-hanger-20261114`。

## 改动文件

- `src/shared/lib/seo.ts`：新增按语言与路径定义的 `extraIndexedPaths`，只放开指定三页；`coreIndexedPaths` 不变。注释记录用户 2026-11-14 的决定。
- `CLAUDE.md`：SEO 规则注明三个例外，西语和其他小语种专题页仍 noindex。
- `src/config/locale/keywords/ja/remove-hanger.json`
- `src/config/locale/keywords/vi/xoa-moc-treo-khoi-anh-quan-ao.json`
- `src/config/locale/keywords/pt/remover-cabide-foto-roupa.json`：三份文案仅改 title、description、H1、副标题和第一内容段。
- `src/config/sitemap-lastmod.json`：仅更新三个目标页面日期。
- `tests/seo-indexing.test.ts`：三个测试覆盖例外、语言路径隔离、其他专题页仍 noindex、原核心页策略和五语 hreflang。
- 本报告。

## 三页改前／改后

以下是本地生产 HTTP 回读的实际内容；title 包含系统按长度自动追加的品牌后缀。三页原先偏重去衣架后的立体图，本次保留当地“去衣架”表达，并明确隐形模特和平铺两种成品。本轮没有做新的关键词搜索量调研。

### `/ja/remove-hanger`

| 字段        | 改前                                                                                                                  | 改后                                                                                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| title       | 服の商品写真からハンガーを消す \| Ghost Mannequin Tool                                                                | 服の写真からハンガーを消す｜ゴーストマネキン・平置き画像に \| Ghost Mannequin Tool                                                                                       |
| h1          | 服の商品写真からハンガーを消す                                                                                        | ハンガー掛けの服を、ゴーストマネキン・平置きの商品写真に                                                                                                                 |
| description | ハンガー掛けの服を立体感のある商品写真に。襟内側の参考写真、正面・45°、白・薄いグレー背景を選び、タグや縫い目を確認。 | ハンガー掛けで撮った服の写真を、立体感のあるゴーストマネキン画像や平置き画像に。AIでハンガーを消し、商品写真を整えます。襟元や柄、シルエットは生成後に確認してください。 |

首屏引导：壁やドアに掛けて撮った服の写真を活用できます。このページではハンガーを消して立体的なゴーストマネキン画像に。平置き画像にしたい場合は、平置きツールへ進んでください。服全体が写った一枚を使い、仕上がりの襟元や柄、形を実物と見比べましょう。

第一内容段：新商品を一着ずつトルソーに着せる時間がないとき、ハンガー掛けの撮影は便利です。フックや肩の角、壁の影が気になる写真も、ゴーストマネキン画像や真上から見た平置き画像の元写真として使えます。このページのツールは立体感のある仕上がりに、平置きツールは服を広げた見せ方に整えます。

### `/vi/xoa-moc-treo-khoi-anh-quan-ao`

| 字段        | 改前                                                                                                                                                        | 改后                                                                                                                                             |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| title       | Xóa móc treo khỏi ảnh quần áo bằng AI \| Ghost Mannequin Tool                                                                                               | Xóa móc treo ảnh quần áo: ma-nơ-canh vô hình hoặc trải phẳng                                                                                     |
| h1          | Xóa móc treo khỏi ảnh quần áo                                                                                                                               | Xóa móc treo, tạo ảnh ma-nơ-canh vô hình hoặc ảnh quần áo trải phẳng                                                                             |
| description | Dùng ảnh quần áo trên móc treo để tạo ảnh ma-nơ-canh vô hình. Xử lý tối đa 10 ảnh mỗi loạt, xem cách tính tín dụng và kiểm tra chi tiết trước khi đăng bán. | Biến ảnh quần áo trên móc treo thành ảnh ma-nơ-canh vô hình hoặc ảnh trải phẳng bằng AI. Kiểm tra cổ áo, họa tiết và dáng đồ trước khi đăng bán. |

首屏引导：Tận dụng ảnh chụp quần áo trên móc treo để làm ảnh sản phẩm. Công cụ trên trang này tạo dáng ma-nơ-canh vô hình; nếu muốn ảnh nhìn từ trên xuống, hãy chuyển sang công cụ tạo ảnh trải phẳng. Tải ảnh chụp trọn món đồ và kiểm tra cổ áo, họa tiết, dáng đồ sau khi tạo.

第一内容段：Chụp trên móc treo giúp shop chuẩn bị ảnh sản phẩm nhanh, nhưng móc, góc nhọn ở vai và bóng trên tường dễ gây rối mắt. Bạn có thể dùng chính ảnh đó để tạo dáng ma-nơ-canh vô hình trên trang này, hoặc chuyển sang công cụ ảnh trải phẳng để trình bày món đồ như được đặt trên mặt phẳng.

### `/pt/remover-cabide-foto-roupa`

| 字段        | 改前                                                                                                                                           | 改后                                                                                                                                                                |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| title       | Remover cabide da foto de roupa com IA \| Ghost Mannequin Tool                                                                                 | Remover cabide da foto: manequim invisível ou flat lay                                                                                                              |
| h1          | Remover cabide da foto de roupa                                                                                                                | Da foto no cabide ao manequim invisível ou flat lay                                                                                                                 |
| description | Transforme a foto da peça no cabide em manequim invisível. Use referências da gola, escolha fundo branco ou cinza-claro e confira os detalhes. | Transforme fotos de roupas no cabide em imagens com manequim invisível ou peças estendidas em flat lay. Use IA e confira gola, estampa e formato antes de anunciar. |

首屏引导：Aproveite a foto da roupa no cabide para criar uma imagem de produto. Nesta página, a IA remove o suporte e dá volume à peça com efeito de manequim invisível. Para mostrar a roupa estendida e vista de cima, abra a ferramenta de flat lay. Confira gola, estampa e formato antes de publicar.

第一内容段：Fotografar no cabide é prático para cadastrar uma coleção, mas o gancho, as pontas nos ombros e as sombras da parede podem distrair. Use a foto que sua loja já tem para criar uma peça com volume no manequim invisível ou uma apresentação estendida, vista de cima, no flat lay. O gerador desta página cria o manequim invisível; o link para flat lay leva à outra opção.

## 产品与价格核对

三页仍在当前页面生成 ghost mannequin，通过已有平铺链接进入 flat-lay 工具；文案明确这一路径，没有暗示当前页面新增输出切换功能。保留现有批量上限、参考图及生成限制说明。

价格段原本使用共享事实占位符，未改动：Standard 每张 2 credits，10 张 20 credits，200 张 400 credits；试用成图解锁 $0.50 不增加 credits、不是订阅，套餐为一次性购买。定价一致性已有测试通过，HTTP 回读无残留事实占位符。未修改 `apparel-copy-facts.ts` 或定价页。

## Sitemap、lastmod 与 robots

- 修改前后分别执行生产构建，以 `next start -p 3414` 本地回读；公开域名配置为 `https://www.ghostmannequintool.com`。
- 依据 `sitemap-lastmod.json` 完整公开页面清单，前后各回读 **178 页，全部 200**。仅指定三页从 `noindex, follow` 变为默认 `index, follow`，其余 **175 页** robots meta 与 X-Robots-Tag 均不变，包括 `/es/quitar-percha-foto-ropa`。
- 延续现有实现：可收录页面不输出 robots meta，默认 index/follow；三页无 noindex 或 X-Robots-Tag 限制。
- 三页 canonical 均为各自正式域名 URL，各页恰好一个 H1。
- Sitemap **97 → 100**，新增且仅新增 `/ja/remove-hanger`、`/vi/xoa-moc-treo-khoi-anh-quan-ao`、`/pt/remover-cabide-foto-roupa`。
- en、zh、ja、vi、pt 五个去衣架页在 HTML 与 sitemap 互列；标签为 `en`、`zh-Hans`、`ja`、`vi`、`pt-BR`；`x-default` 为英文 `/remove-hanger-from-photo`；无西语 alternate。
- 原有 97 条 URL 全部保留；除 en/zh 去衣架页新增 alternate 外，其他原有 sitemap 条目完全不变（解析 XML 后逐条比较）。
- 执行 `node scripts/sitemap-lastmod.mjs --paths=ja:/remove-hanger,vi:/xoa-moc-treo-khoi-anh-quan-ao,pt:/remover-cabide-foto-roupa`。只有三项日期改变；规则不把 SEO/hreflang 当作可见内容依赖，因此 en/zh 日期保持原值。

## 测试结果

- 指定安装 `npx pnpm@10.18.3 install --frozen-lockfile` 成功。默认 npm 缓存不可写，改用本工作目录缓存；未改锁文件。
- 前后两次生产构建均通过；最终执行 pnpm 10.18.3 的 `pnpm build`。系统 pnpm 11 曾尝试自动重装并中止，随后固定 PATH 到已安装的 10.18.3。
- 新增 SEO 测试 **3/3**，现有 **165/165**，共 **168/168 通过，0 跳过、0 失败**。
- 全套使用 `tsx --test --test-concurrency=1 tests/*.test.ts tests/*.test.mjs` 对应测试集合、全新本地 SQLite，TMPDIR 指向本工作目录。两个旧测试硬编码 `ghost-batch2-20261114`，执行时仅在临时副本中替换为当前目录名，保持原执行顺序，结束删除副本；原测试文件未改。
- 首轮误用生产公开域名，导致管理员 localhost 来源校验失败；改为测试要求的 `NEXT_PUBLIC_APP_URL=http://localhost:3000` 和 `AUTH_URL=http://localhost:3000`，换全新库后全套通过，未因此改产品代码。
- 三项 lastmod `--check` 通过，`git diff --check` 通过；Prettier 只处理本轮改动文件。
- HTTP 前后差分、sitemap 集合差分、五语互链及价格占位符断言全部通过。

## 本地证据与维护

缓存和验收证据保留在工作区 `node_modules/.cache/open-hanger/`：`before.json`、`after.json`、`before-sitemap.xml`、`after-sitemap.xml`、`build-before.log`、`build-after.log`、`tests.log`。该目录不进入 Git。

决策已写入 SEO 注释和 CLAUDE.md，本报告保存验收结果。小范围变更不扩展到旧项目记录清理或其他线上任务。下一步仅供用户审阅本地 diff，本次不发布。

## SEO 审计修复

2026-11-15，在 `984fe17` 上完成本地修改和生产构建回读。只执行任务书 1–10；没有 commit、push、部署、SSH、IndexNow 或付费调用。审计目录只读。`apparel-copy-facts.ts`、六语套餐对象、金额、积分及支付配置均未修改。

### 逐项结果

| 项目              | 结果与范围                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. llms.txt       | 补齐五个工具/用途链接及两个指南链接；两篇指南均 `published: true`、已在 sitemap 内且 HTTP 200。清理列表内部空行，登录改为 email or Google，注明邮件验证及 Google 验证含义。配置核对后写入 Starter USD 2.99 / 10 次 Standard、USD 0.50 只解锁已有图且不增加生成次数、Standard 每次 2 credits、税前和 2026-11-15 日期。没有 `llms-full.txt` 文件或生成入口，故无该文件同步项。                           |
| 2. 价格 JSON-LD   | 六语 pricing 增加同一 Product 的五个一次性包 Offer，name 含 Standard 张数，price/currency 读取原英文套餐配置；URL 指向对应语言 pricing。首页、四个核心工具、全部关键词工具页及 batch 页的现有 WebApplication 增加 AggregateOffer；范围为五个生成包，最低 USD 2.99、最高 USD 99.99、数量 5，全部计算得出，排除不含生成次数的单图解锁。未加评分或评论。                                                  |
| 3. Organization   | 全站根实体增加正式域名 `/#org`、与 llms 首句一致的 description、公开客服邮箱和 contactPoint；邮箱来自既有 `envConfigs.support_email`，Contact 页面代码及 HTTP 均确认公开为 `hello@ghostmannequintool.com`。所有现有 WebApplication 以 publisher 引用该实体；batch 的应用名称改为 Ghost Mannequin Tool，页面 title/H1 不动。未编造运营主体、社媒或 sameAs。                                             |
| 4. 定价日期       | 六语定价卡下显示翻译后的“Prices last updated: 2026-11-15”。日期唯一配置为 `PRICES_LAST_UPDATED`；新增同步脚本让 llms 的价格和日期跟随配置，并有 `--check` 测试。                                                                                                                                                                                                                                       |
| 5. App 示例       | 复用公开 D14G（香槟色系带衬衫衣架图）和 D7G（浅蓝牛仔短裤平铺图）两组 before/after，保留原样例说明、模式和具体 alt。资料明确这些是 AI 生成的手机拍摄风格素材，因此页面明示模拟来源，未冒称真实手机实拍，也未使用私人图。复用 ExamplePair 的尺寸占位和响应式布局，未新增图片文件。                                                                                                                      |
| 6. Flat lay title | 英文改为 `AI Flat Lay Generator: Hanger, Mannequin or Model to Flat Lay`，实际 HTML title 为 61 字符；H1 不动。                                                                                                                                                                                                                                                                                        |
| 7. Ghost H1       | 发现原 `h1` 也用于关键词页推荐卡，所以保留共享字段，新增仅该页面读取的 `page_h1`。英文 H1 改为 `Ghost Mannequin Effect Online: Photo to Invisible Mannequin Image`，其他页面 H1 和推荐卡文案不受影响。                                                                                                                                                                                                 |
| 8. FAQ 与内链     | 实际有 7 个 help 子页，全部各有两个相关工具/用途页 FAQ 入口。六语 ghost/flat-lay 及需要调整的关键词页把专属问题移到通用问题前，保持原问答内容；可见 FAQ 与 JSON-LD 均读取同一数组，HTTP 校验顺序一致。其他已符合顺序的页面不动。                                                                                                                                                                       |
| 9. 技术头         | 关闭 poweredByHeader；删除对外 x-url/x-pathname，pathname 仅保留在上游请求。增加 nosniff 和 strict-origin-when-cross-origin；保留已有敏感流程更严格的 no-referrer 规则。`/en` 与 `/en/*` 改为 308，保留查询参数。未加 HSTS/CSP。`x-middleware-rewrite` 保留：Next 16 的路由实现用它解析 next-intl 重写目标，并再次写入响应；直接删除会破坏语言路由，不能确认安全时按任务书不删，未修改框架或托管配置。 |
| 10. Sitemap       | 只更新有可见内容变化的 28 个语言/路径 lastmod，未因共享 Organization 或纯 schema 变动批量刷新其余日期；使用原脚本 `--paths` 限定后校验。sitemap 仍为原来的 100 个 URL。                                                                                                                                                                                                                                |

help 入链：`supported-file-formats-and-sizes` 来自 app 和 clothing-photo-editor；其余 `edit-many-clothing-photos`、`fix-inside-collar`、`failed-generation`、`credit-expiry-and-subscriptions`、`output-size`、`label-or-collar-changes` 均来自 ghost-mannequin 与 flat-lay 的相关 FAQ。help 只存在英文，因此没有创建虚假的本地化 help URL。

### Rich Results 规则自查与 TODO

- Product 已有 name 和 offers；各 Offer 有 price、priceCurrency、url；AggregateOffer 有 lowPrice、priceCurrency，并补充 highPrice、offerCount 与子 Offer。按 [Google Product snippet 规则](https://developers.google.com/search/docs/appearance/structured-data/product-snippet) 做字段自查，没有真实 review/aggregateRating 时允许仅提供 offers，可能有非致命警告。
- **不宣称通过 Google 软件应用富结果资格检查**：[Google SoftwareApplication 规则](https://developers.google.com/search/docs/appearance/structured-data/software-app) 要求 `offers.price` 及真实评分或评论。本任务要求的是 AggregateOffer，且没有可核实评分；保留真实价格数据，未为追求绿灯虚构评分或随意把单个套餐价当成整个应用价格。未运行线上 Rich Results Test，也未部署。
- TODO：待站方提供并核实外部品牌资料页后再加 sameAs；提供真实运营主体资料后再补实体信息。
- TODO：若后续确需隐藏 `x-middleware-rewrite`，在部署出口层评估，并验证所有语言路由与 RSC 导航；本次禁止部署，保留该必要路由头。
- TODO：如需要“手机实拍”案例，需另行提供可公开使用的真实原图和来源证明；本次仅复用已公开模拟素材。
- 不执行审计中其余建议：未调整受保护页面 title/H1、未改小语种收录策略、未新增同行点名内容、未改公司资料、未做缓存/Cloudflare/指南图片等扩展修复。

### 验证结果

- 指定依赖安装 `npx pnpm@10.18.3 install --frozen-lockfile` 成功。默认 npm 缓存不可写，改用已有工作区缓存；锁文件不变。
- 最终 `pnpm build`（固定 pnpm 10.18.3）通过，TypeScript 检查通过。Prettier 仅处理本轮改动文件。
- 全套测试 **170/170 通过，0 失败、0 跳过**，含新增两项配置来源/六语 Offer 与 AggregateOffer 一致性、llms 日期价格同步测试。初轮新 SQLite 尚未建表导致数据库测试失败，初始化隔离本地测试库后全套通过；未为此改业务代码。沿用既有测试临时路径适配方式，结束移除临时副本。
- 基线本地生产 HTTP 回读 **178 页 / 全部 200 / sitemap 100**；最终生产回读同样 **178 页 / 全部 200 / sitemap 100**。所有页面 robots、X-Robots-Tag、canonical 和 hreflang 与 984fe17 基线一致（包括昨天开放的三页），sitemap URL 集合完全一致。
- 所有 JSON-LD 可解析；现有 WebApplication 均有五包 AggregateOffer 和 publisher；六语 pricing 均有 Product/五项 Offer 及可见日期。可见 FAQ 与结构化 FAQ 顺序相同，无残留 `[[事实占位符]]`。
- 全部页面 title/H1 对比只有授权的英文 flat-lay title、ghost-mannequin H1 改变。五个明确受保护页面均保持原 title/H1。
- 全部 178 页确认 x-powered-by、x-url、x-pathname 不再输出；nosniff 与 strict-origin-when-cross-origin 正确。`/en/pricing?check=1` 实测 **308 → /pricing?check=1**。必要的 x-middleware-rewrite 仍在，见上方原因。
- 四张示例图通过本地生产图片优化 URL 返回 200；alt 分别描述衬衫衣架输入/隐形模特结果、牛仔短裤平铺输入/隐形模特结果，未使用私人存储。未另做浏览器视觉或手机实机验收。
- 六语 pricing 的整个 `page` 套餐配置对象与 HEAD 深度比较完全相同；`apparel-copy-facts.ts` 无 diff；28 项 lastmod 限定校验通过，`git diff --check` 通过。

### 改动文件

- `docs/site-upgrade/2026-11-14-open-locale-hanger.md`
- `next.config.mjs`
- `public/llms.txt`
- `scripts/sync-llms-pricing.ts`
- `src/app/[locale]/(landing)/[...slug]/page.tsx`
- `src/app/[locale]/(landing)/ai-fashion-model/page.tsx`
- `src/app/[locale]/(landing)/batch-clothing-photo-editor/page.tsx`
- `src/app/[locale]/(landing)/clothes-color-changer/page.tsx`
- `src/app/[locale]/(landing)/flat-lay/page.tsx`
- `src/app/[locale]/(landing)/ghost-mannequin-app/page.tsx`
- `src/app/[locale]/(landing)/ghost-mannequin/page.tsx`
- `src/app/[locale]/(landing)/page.tsx`
- `src/app/[locale]/(landing)/pricing/page.tsx`
- `src/app/[locale]/layout.tsx`
- `src/config/locale/keywords/en/clothing-photo-editor.json`
- `src/config/locale/keywords/en/remove-hanger-from-photo.json`
- `src/config/locale/keywords/en/remove-person-from-clothing-photo.json`
- `src/config/locale/keywords/es/quitar-percha-foto-ropa.json`
- `src/config/locale/keywords/ja/remove-hanger.json`
- `src/config/locale/keywords/ja/remove-person-from-photo.json`
- `src/config/locale/keywords/pt/remover-cabide-foto-roupa.json`
- `src/config/locale/keywords/pt/tirar-pessoa-da-foto-de-roupa.json`
- `src/config/locale/keywords/vi/xoa-nguoi-mau-khoi-anh-quan-ao.json`
- `src/config/locale/messages/en/pages/flat-lay.json`
- `src/config/locale/messages/en/pages/ghost-mannequin-app.json`
- `src/config/locale/messages/en/pages/ghost-mannequin.json`
- `src/config/locale/messages/en/pages/pricing.json`
- `src/config/locale/messages/es/pages/flat-lay.json`
- `src/config/locale/messages/es/pages/ghost-mannequin.json`
- `src/config/locale/messages/es/pages/pricing.json`
- `src/config/locale/messages/ja/pages/flat-lay.json`
- `src/config/locale/messages/ja/pages/ghost-mannequin.json`
- `src/config/locale/messages/ja/pages/pricing.json`
- `src/config/locale/messages/pt/pages/flat-lay.json`
- `src/config/locale/messages/pt/pages/ghost-mannequin.json`
- `src/config/locale/messages/pt/pages/pricing.json`
- `src/config/locale/messages/vi/pages/flat-lay.json`
- `src/config/locale/messages/vi/pages/ghost-mannequin.json`
- `src/config/locale/messages/vi/pages/pricing.json`
- `src/config/locale/messages/zh/pages/flat-lay.json`
- `src/config/locale/messages/zh/pages/ghost-mannequin.json`
- `src/config/locale/messages/zh/pages/pricing.json`
- `src/config/seo-offers.ts`
- `src/config/sitemap-lastmod.json`
- `src/proxy.ts`
- `tests/seo-offers.test.ts`

### 本地证据与接力

证据在 `node_modules/.cache/seo-audit/`（不入 Git）：`before.json`、`before-sitemap.xml`、`after.json`、`after-sitemap.xml`、`http-final.log`、`build-final.log`、`tests.log`、`lastmod-keys.json`，以及本次 HTTP 断言脚本。报告为本轮接力入口；下一步仅审阅本地 diff，不恢复历史任务或自动发布。价格事实后续更新时运行 `node_modules/.bin/tsx scripts/sync-llms-pricing.ts`，测试中的 `--check` 会检查同步。维护范围仅本轮文档与脚本，不清理旧项目材料。

## 邮箱防混淆（2026-11-15）

在上一轮未提交的 SEO 审计修复基础上继续，仅修改本地代码；未 commit、push、部署、SSH、IndexNow、调用付费接口或修改 Cloudflare 设置。

### 已改位置与实现

- 新增 `src/shared/blocks/common/public-email.tsx`：邮箱只取 `envConfigs.support_email`，不接受外部邮箱、href 或 HTML 参数。普通链接/纯文本以 `dangerouslySetInnerHTML` 输出完整 `<!--email_off-->…<!--/email_off-->`，对 `& < > " '` 做 HTML 转义；邮件主题仅允许 report/catalog 两个固定选项。
- 六语 `/contact` 共用页面改用 `PublicEmail`，保留原链接 class、截断文本和箭头。带 React 子元素的链接使用两个隐藏 span 输出固定起止注释，注释在原始 HTML 流中包住整个链接；正文和属性仍由 React 转义，不把翻译文案或图标注入 innerHTML。隐藏标记不占布局空间。
- `src/themes/default/blocks/site/image-download.tsx` 的客服实验分支同样处理，保留六语翻译标签、`link-u w-fit text-sm` 和 `Catalog photo question` 邮件主题，移除硬编码邮箱。
- `src/mdx-components.tsx` 注册组件；六语 `content/pages/acceptable-use-policy*.mdx` 中的举报和申诉链接、六语 `content/pages/terms-of-service*.mdx` 的纯文本邮箱全部替换。AUP 保留举报邮件主题，条款仍为纯文本，不额外改成链接。共 12 份 MDX，无遗漏的已知静态客服邮箱正文。
- 新增 `tests/public-email.test.tsx` 三项测试：注释/链接/固定主题、富文本子元素与 class 保留、异常邮箱配置的转义及空值处理。

### 未改位置与原因

- 已搜索 `src/` 与 `content/` 的邮箱字面量、`support_email` 和 `mailto:`。页脚、隐私页、help、付款结果页未发现直接输出客服邮箱的位置，现有联系页入口保持不变。下载区的客服链接已单独覆盖。
- en/zh 管理后台侧栏的 `support@your-domain.com` 是模板占位地址，不是本次公开客服邮箱，未借此修改后台内容；通用 top-banner 的 mailto 协议判断不是邮箱输出位置。
- Organization/ContactPoint JSON-LD 的 email 不包注释、不修改。**本地无法验证 Cloudflare 的实际处理行为，包括 script 内容是否保持原样；需另行获授权上线后用 curl 检查正文注释、原始 mailto 和 JSON-LD email，确认未被改为 `/cdn-cgi/l/email-protection`。** 本次没有上线。
- 仅改变 HTML 表达方式，可见文案未变；依本任务要求不更新 sitemap/lastmod、robots、canonical，也未改价格、积分、套餐、`apparel-copy-facts.ts` 或收录策略。

### 验证结果

- `npx pnpm@10.18.3 install --frozen-lockfile` 成功，锁文件未变；使用工作区 npm 缓存。系统 pnpm 版本不匹配时启动失败，改用指定版本完成构建。
- 固定 pnpm 10.18.3 的 `pnpm build` 成功（含 TypeScript 检查）；Prettier 只处理本轮改动文件。
- 全套测试 **173/173 通过，0 失败、0 跳过**。首次复用上轮已写入数据的本地测试库导致计数断言失败；随后复制表结构并清空专用本地副本，重新执行全套通过，未访问线上数据库。沿用上轮测试路径临时适配，副本已移除。
- 改动前后本地生产 HTTP 回读 **178 页均 200**。所有页面的可见正文（排除 script/style、规范化空白）完全一致；六语 contact/AUP/terms 的邮箱均位于注释范围内，去掉该范围与 script 后没有剩余客服邮箱。
- `/contact` 等原始 HTML 可以直接 grep 到 `<!--email_off-->` 和 `mailto:hello@ghostmannequintool.com`；六语 AUP 保留 mailto，条款保持纯文本。下载区的条件显示分支用组件渲染测试验证，未登录触发真实购买或实验。
- 178 页 robots、X-Robots-Tag、canonical、hreflang、title/H1 和 description 与上轮基线一致；`robots.txt` 字节一致；sitemap XML 字节一致，仍为 **100 条**。未执行浏览器截图/实机视觉验收；本次核验的是可见文本、链接 class/子元素和无布局占位的注释标记。
- 178 页 JSON-LD 均可解析，展开数组后与上轮基线内容完全一致。`git diff --check` 通过。
- 本地证据在 `node_modules/.cache/email-obfuscation/`：构建、安装、测试日志，前后正文及 robots 快照，contact/AUP 原始 HTML、回读脚本；SEO 回读结果为 `node_modules/.cache/seo-audit/email-after.json` 和 `email-after-sitemap.xml`。以上缓存不入 Git。
