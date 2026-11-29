# 指南多语言验收（2026-10-02）

工作区 `/private/tmp/ghost-guides`，分支 `codex/guides-i18n`，从 `origin/main` 的 `5a13b1c` 开始。无 APIMart 调用，实际花费 **$0.00**。

## 验证结果

- `pnpm exec tsc --noEmit -p .` 通过；`pnpm build` 通过。执行时加 `--config.verify-deps-before-run=false`，避免本机 pnpm 11 的运行前依赖检查自动重装；依赖目录已独立复制，构建使用 `NEXT_PUBLIC_APP_URL=https://www.ghostmannequintool.com VERCEL=1`，未修改任何 `.env*`。
- 本地生产服务器遍历全部 30 篇指南和 6 个列表：HTTP 200，每页只有 1 个 H1，本语言 canonical，6 个语言及 x-default 的 hreflang，最终渲染 title ≤60 字符、description ≤160 字符，无 meta keywords。
- 30 篇指南都有 Article（站点 Organization 作者、inLanguage、datePublished、dateModified）和 BreadcrumbList；6 个列表也有 BreadcrumbList。
- sitemap 有 30 条指南 URL，每条都有 7 个 alternates。
- 指南、导航及正文共 132 个不同的内部路径均未返回 404。
- 所有 25 篇译文的外部来源链接集合与对应英文原文完全一致；价格、像素、平台比例、占比保持原数字。
- 实际临时移出 `how-to-shoot-clothing-flat-lay.ja.mdx`：日文 URL 返回 404，该页面不出现在日文列表和 Learn 菜单，工具页不链接它，sitemap 减为 29 条且不含缺译 URL。随后已恢复文件。底层 pagesSource 的 `fallbackLanguage: null` 阻止 Fumadocs 默认继承英文内容。
- 未登录访问 `/my-images`、`/settings` 均 307 到 `/sign-in?callbackUrl=...`，私有页面的保护保持有效。
- Chrome 控制台无错误。截图使用 OpenCLI 的独立会话；会话已关闭。1440 × 900 电脑、390 × 900 手机均已查看。

## 截图

- [中文指南：电脑](zh-guide-desktop.png)
- [中文指南：390px](zh-guide-390.png)
- [中文指南：页尾 CTA、相关用途、更多指南](zh-guide-desktop-bottom.png)
- [日文列表：电脑](ja-guides-desktop.png)
- [日文列表：390px](ja-guides-390.png)
- [逐页 SEO 检查数据](seo-results.json)

使用固定视口截图避免 OpenCLI `--full-page` 通过全页高度模拟 viewport 后引发原有 `min-h-screen` 布局拉伸。真实 DOM 中最后的指南链接至页脚仅有文章既定 128px 底部留白，没有截图伪影中的长空白。

## 日期来源与审查注记

`datePublished` 直接来自原英文 MDX 的 `created_at`：前三篇 2026-09-30，平铺拍摄与费用两篇 2026-10-01；新增翻译和 SEO 更新日期为 2026-10-02。日期集中写在 `guides.ts`，没有猜测首次发布日期。

背景能力已按 `src/config/apparel.ts` 区分核对：隐形模特工具只有白底和浅灰底；平铺工具仍有白底、浅灰底、木纹和亚麻背景。原英文指南的木纹/亚麻均处于平铺语境，与现有能力一致。五语言译文保留这些平铺工具选项；没有修改英文正文。无需本任务决定处理模式或积分档位。

## 公共接口

`GuideLinks({ slugs?, tool?, limit? })` 支持六语言，只链接该语言已存在的已发布指南；关键词页可传 `tool` 与 `limit={2}`。`loadGuides(locale, tool?)` 提供本语言标题与 CTA，`guideLocales(slug)` 用于有效 alternates。其他任务不得覆盖本任务的 `pages/guides.json`。
