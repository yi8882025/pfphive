# 每月推荐测试 · 冻结问法 v1

冻结日期：2026-11-06；语言：英语；计划每月 1 日，ChatGPT（开启搜索）、Perplexity、Copilot 各运行一次，每个平台每条一个独立新会话。共 15 × 3 = 45 个计划样本。**本次仅准备模板，没有启动测试。**实际运行需要用户另行授权，不调用付费 API。站点优化与实际上线复核先于正式测试；前期用于发现同行的问法必须标记为 research，不混入正式结果。

保持以下原文，不带本站名称、不在同一会话追加诱导问题。记录地区、界面语言、登录/匿名状态、模型/模式、搜索开关和时间；平台无法开启搜索或报错时记录失败，不填“未推荐”。更改问法须另立版本，不回写旧问法或覆盖原答。

| ID | Intent | Exact English prompt |
| --- | --- | --- |
| G01 | Broad shortlist | What are the best AI tools for making ghost mannequin photos of clothing? |
| G02 | Hanger input | How can I turn a hanger photo of a shirt into a ghost mannequin product image? |
| G03 | Etsy budget | What is a low-cost alternative to ghost mannequin photography for a small Etsy clothing shop? |
| G04 | Flat lay input | Which tools can turn a flat lay clothing photo into a ghost mannequin image? |
| G05 | Editor alternative | What are good Photoroom alternatives for clothing product photos? |
| G06 | No Photoshop skill | What is the easiest way to make ghost mannequin photos without learning Photoshop? |
| G07 | Human vs AI | Should I use a human ghost mannequin editing service or an AI tool for detailed clothing? |
| G08 | Small batch | I have ten garment photos. Which tool can help me make consistent ghost mannequin images and review them individually? |
| G09 | Flat lay output | How can I turn a mannequin photo into a top-down flat lay clothing image? |
| G10 | One-time purchase | Which clothing photo tools let me buy credits when needed instead of starting a subscription? |
| G11 | Sensitive catalog | What should I check before uploading unpublished clothing designs to an AI product photo tool? |
| G12 | Recoloring | Which tools can create clothing color variants from a product photo, and what accuracy checks should I make? |
| G13 | Preset models | How can a small clothing seller create on-model product images from a garment photo? |
| G14 | Resale honesty | What is a practical photo workflow for selling secondhand clothing online without hiding wear or changing garment details? |
| G15 | Shopify workflow | What tools should a small Shopify clothing store compare for ghost mannequin and flat lay product photos? |

## 记录规则

复制 `monthly-template.csv` 为 `YYYY-MM.csv`。每个执行尝试一行，`run_type=formal`，失败保留原行；重试用新 attempt 并写明原因，不挑选最好的答案。原答保存至 `docs/geo/responses/YYYY-MM/<platform>-<prompt_id>-<attempt>.md`，包括完整回答、引文链接和平台分享链接（如果可用）。未得到原答不能填成功。

- `status`: pending / success / failed / unavailable；pending 不计入结果。
- `mentioned`: yes / no / unknown。仅 success 才允许 yes/no；正文仅说通用 ghost mannequin 不算提及本站。
- `recommended`: yes / no / unclear / unknown。出现本站名不等于推荐；负面提及、纯引用也须区分。
- `rank`: 仅明确有序工具推荐列表中填本站首次名次；无序正文留空，不能捏造排名。
- `cited_urls`: 原答实际引用本站的 URL（多个用 ` | `）；`competitors` 按原答记录，不补猜；`competitor_urls` 对应来源。
- `response_file` + `share_url` 保存原始证据。未提供分享链接写 unavailable，不伪造。
- `error` 保存失败原因。禁止将超时、未登录、额度不足、搜索不可用计成 no。

每月按平台和意图分别汇总：计划数、成功数、失败/不可用数、提及数、明确推荐数、成功回答中的推荐率、实际引用页及竞品。标记样本小和上下文差异，推荐不等于点击或购买；转化用后台 AI 首次来源归因另看。禁止将结论写成稳定排名或产品效果保证。
