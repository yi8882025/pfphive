# AUP 验收 — 2026-10-08

本地生产服务器：`http://127.0.0.1:3098`。代码位于用户指定的 `codex/aup-content-policy` worktree。

- 构建通过：`NEXT_PUBLIC_APP_URL=https://www.ghostmannequintool.com VERCEL=1 pnpm --config.verify-deps-before-run=false build`。本机 pnpm 11 的自动依赖安装检查已关闭；仅在独立 worktree 中复制依赖，未修改主目录或环境文件。构建有既有 baseline-browser-mapping 数据过期提醒，不影响构建结果。
- 浏览器遍历英文根路径及 es/ja/pt/vi/zh 的 `/acceptable-use-policy`：200、单个 H1、六个独立禁止条目、本语言 canonical、六语种和 x-default 的 hreflang、无 noindex。
- 实际点击每个语言的页脚 AUP 入口及 Terms 正文 AUP 链接，均能抵达本语言政策页。
- 每种语言分别检查 1440 × 900 与 390 × 844：无水平溢出，页脚入口可见。保存英文和中文的页首与页脚截图。
- 最终版本复查六语种联系页：均 200，邮箱及 mailto 为 hello@ghostmannequintool.com。
- sitemap 包含六个政策 URL，robots 未禁止 AUP；浏览器未出现 pageerror。

逐页数据见 [results.json](results.json)。截图名称含语言、宽度及位置，例如 [英文手机页脚](en-390-footer.png)、[中文电脑政策](zh-1440.png)。

审核措辞依据：

- `src/app/api/apparel/upload/route.ts`：登录检查，调用服务端文件校验。
- `src/shared/services/apparel.ts`：`checkAndNormaliseUpload` 校验 MIME、真实图片格式、文件大小及尺寸；`startImageEdit` 发送上游生成请求；`getImageEdit` 读取上游失败原因。文件校验不是语义审核。
- `src/app/api/apparel/generate/route.ts`：校验输入属于当前用户，处理上游启动失败并记录拒绝分类。
- `src/app/api/apparel/query/route.ts`：处理上游任务失败，记录分类。
- `src/shared/lib/apparel-failure.ts`：匹配 moderation、content policy、safety、nsfw 等拒绝消息，归类为 moderation。
- `src/shared/models/ai_task.ts`：生成失败自动返还积分；政策保留该行为。
- `src/app/[locale]/(landing)/contact/page.tsx`：只有邮件入口，没有联系表单，故 AUP 未声称存在表单。

人工举报审核、2 个工作日确认/7 天处置、警告/删除/停用及申诉是运营政策承诺，不是本次新增或自动执行的审核功能。本任务未调用生成接口、未消耗积分。
