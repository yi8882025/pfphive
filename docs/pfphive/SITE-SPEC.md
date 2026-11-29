# PFPHive 站点规格 v0.1

> 状态：草案，待确认。日期 2026-11-24。
> 定位：Discord / 社交平台头像图库站（主产品）+ 同域头像制作器与 AI 生成器（副产品）。
> 对标：discordpfp.gg（结构）、pfps.gg（类目覆盖）、memepfp.com（AI 原创图 + 生成器同域）。
> 候选域名：pfphive.com（未注册）。

---

## 1. 核心原则

1. **图库为主，工具为辅。** 首页、导航、站内资源都优先服务「找图拿走」的用户；工具页只接 make / creator / generator 一族词。
2. **一个有量的关键词 = 一个可索引的聚合页。** 单图页、提示词页一律 noindex（标签白名单聚合模式）。
3. **新站不上量。** 第一阶段 60~80 个可索引页；GSC 有曝光的词 ≥ 100 个之后才扩页、接 AdSense、做外链。
4. **原创图优先，版权干净。** 第一阶段图片全部为站内 AI 原创生成 + 人工审核；不托管商用动漫截图；IP 角色词留给后期的用户上传通道（需先有权利声明 + DMCA 下架流程）。
5. **快。** 图片 webp/avif、多尺寸、懒加载、CDN；类目页首屏不等 JS。

---

## 2. URL 地图与索引规则

| 页面类型 | URL | 索引 | 打的词 | 说明 |
|---|---|---|---|---|
| 首页 | `/` | index | discord pfp、pfp | 图库首页：精选 + 类目入口 + 标签矩阵 + 最新 |
| 横幅库 | `/banners/` | index | discord banner(s)、banner discord | 第二条主线，结构同类目页 |
| 横幅子类 | `/banners/<category>/` | index（白名单内） | anime discord banner 等 | 第二阶段 |
| 类目页 | `/pfps/<category>/` | index | anime pfp、cat pfp、matching pfp… | 一类一页 |
| 标签聚合页 | `/tag/<keyword>/` | index（**仅白名单**） | dark anime pfp、purple anime pfp、invisible pfp… | 争排名的主力：文案 + 聚合图 + 工具区 |
| 单图 | **默认无独立 URL**：在类目页 / tag 页内用灯箱弹窗展示（`?img=<id>` 不进索引） | — | — | 图片的落地页天然就是可索引的聚合页，广告也落在同一页 |
| 单图分享页（可选） | `/pfp/<id>-<slug>/` | **noindex** + canonical 指向其主 tag 页 | — | 仅为分享链接存在 |
| 成套页 | `/set/<id>-<slug>/` | **noindex, follow** | — | 同一角色/配色的头像+横幅+服务器图标 |
| 制作器 | `/discord-pfp-maker/` | index | discord pfp maker | 浏览器端编辑器（免费）+ AI 生成标签页（限量） |
| AI 生成器 | `/ai-pfp-generator/` | index | ai pfp generator | 第二批 |
| 动漫制作器 | `/anime-pfp-maker/` | index | anime pfp maker | 第三批（最弱占位 DR 47，按 DR 47 门槛理解） |
| 组合器 | `/maker/` | index | profile maker、discord profile maker | 第二阶段：主色 + ≤6 标签 → 成套 |
| 搜索 | `/search?q=` | **noindex** | — | 无结果时给生成入口 |
| 账号/积分/后台 | 沿用现有 | noindex | — | — |

**通用规则**
- canonical 一律自指；分页 `?page=2` 自指 canonical，不 noindex。
- 筛选/排序参数（`?color=`、`?sort=`）canonical 指回无参数版本。
- 未进白名单的标签页：可以访问（给用户筛选），但 `noindex, follow`。
- 白名单由后台维护：一个标签页进白名单的条件 = 有搜索量的关键词 + ≥ 24 张合格图 + 有独立文案。

**多语言**
- 英文为主站（无前缀）。
- pt-BR：沿用现有路径 `/pt/...`，hreflang 标 `pt-BR`（值不要求与路径一致）；文案用本地说法（foto de perfil anime），**不直译** anime pfp。第 2 个月起。按 ~1.5 万/月常态量预期。将来若单做葡萄牙再开 `/pt-pt/`。
- de：`/de/...`，hreflang `de`（anime profilbild），第二批。
- 印度：不做印地语；英文站内覆盖 `dp` 说法（例：`/tag/anime-dp/`）。
- 现有模板的 es / ja / vi / zh 语言包：第一阶段关闭路由，避免产生空壳页面。
- 路径定为 `/pt/` + `pt-BR`，定了不再改。

---

## 3. 标签体系（六维，写死）

每个标签：`slug`、`dimension`、各语言显示名、`count`（已发布作品数，实时）、`is_indexable`（白名单）、`keyword`（对应关键词，可空）。

| 维度 | 取值（第一版） |
|---|---|
| style 风格 | anime, chibi, manga, pixel, 3d, cartoon, aesthetic, retro, cyberpunk, soft-pastel, gothic |
| gender 性别 | male, female, neutral, couple(=matching) |
| mood 情绪 | cute, dark, moody, cool, funny, sad, dreamy, aggressive |
| color 主色 | black, white, purple, pink, red, blue, green, yellow, orange, multicolor（另存主色 hex 供色值筛选） |
| subject 主题 | girl, boy, cat, dog, fox, demon, angel, vampire, samurai, mecha, landscape, object, abstract |
| platform 用途 | discord-pfp, discord-banner, server-icon, instagram, tiktok, steam |

- 标签由生成 prompt 直接写入，人工审核时可修正。
- 每张图：主色 hex（自动提取）、dominant palette（3 色）、宽高、文件大小。

---

## 4. 数据模型（新增表，沿用现有 drizzle + sqlite/libsql）

- `pfp_image`：id, slug, type(pfp/banner/icon), status(draft/review/published/rejected), source(ai_internal/user_generated/user_upload), prompt, model, width, height, main_color, palette, file_key, alt_en, alt_pt, alt_de, set_id, downloads, created_at, published_at
- `pfp_tag`：id, slug, dimension, name_en, name_pt, name_de, keyword, is_indexable, count
- `pfp_image_tag`：image_id, tag_id
- `pfp_tag_page`：tag_id, locale, title, h1, intro, faq(json), updated_at —— 白名单页的独立文案
- `pfp_set`：id, slug, title, main_color —— 头像 + 横幅 + 服务器图标成套
- `pfp_download`：image_id, size, platform, created_at（只记计数，用于「Most downloaded」排序）

---

## 5. 图片规格与生产流程

**尺寸**
| 类型 | 原图 | 派生尺寸 | 格式 |
|---|---|---|---|
| pfp | 1024×1024 | 512、256、128（Discord 显示）、64 缩略 | avif + webp，原图 png 备份 |
| banner | 1360×544（5:2） | 680×272、600×240（Discord 推荐） | 同上 |
| server icon | 1024×1024 | 512、128 | 同上 |

- 文件名：`<subject>-<style>-<mood>-<color>-<id>.webp`（例：`girl-anime-dark-purple-1042.webp`），不用随机串。
- alt：模板生成 + 人工修改，例「Dark purple anime girl pfp with headphones」。
- 图片走独立 CDN 路径（R2 + 自定义域，如 `img.pfphive.com`）。**CDN 子域的 robots.txt 不得屏蔽图片目录。**
- 图片 sitemap 挂在承载页上：每条 = 承载它的类目/tag 页 URL + 其上的图片地址，不单独罗列图片。
- 预期：图片搜索是「顺手多一条渠道」，没有数据支持占比，不按大头规划。

**生产流程（之后由 Claude Code 调用生成接口执行，本规格不预先试产）**
1. 按「批次清单」生成：每批指定类目/标签组合 + 数量 + prompt 模板。
2. prompt 模板 = 基础风格描述 + 六维标签 + 负面约束（不出现真实人物、品牌 logo、已知 IP 角色、文字、水印、NSFW）。
3. 生成后写入 `pfp_image(status=review)`，自动提取主色、派生尺寸。
4. 后台审核页：通过 / 驳回 / 改标签（一屏多图，键盘快捷键）。
5. 通过后 `published`，标签 count 自动更新。
6. 批次报告：生成数、通过率、实际成本。

**上架门槛（审核时逐张判断）**
- 主体不变形；没有多余手指或结构错乱；没有文字乱码；缩到 128px 仍可辨认；色彩干净。
- 一个批次通过率 < 60% 就停：调 prompt 或换档位，不加量。
- 多样性：同一标签下不得是同一 prompt 微调出的一串图；构图、角度、配色要有真正差异（批次清单里每个标签至少 5 个不同 prompt 变体）。

**首批计划（量级参考）**：先 300 张、预算上限 $5、不充值（哥飞建议额度；何时开跑由你决定，本规格不预先试产）。之后按类目补到 6 类 × 50 + banners 60 + 成套 20 组。

---

## 6. 页面模板要点

**首页 `/`**
- Title：`Discord PFP – Anime, Aesthetic & Matching Profile Pictures | PFPHive`
- H1：Discord PFPs & profile pictures
- 结构：搜索框 → 标签矩阵（带数量，折叠「更多 N 个」）→ 精选瀑布流（20~30 张）→ 类目卡片 → 最新 → Banners 入口 → 制作器入口（软）→ FAQ。

**类目页 `/pfps/<category>/`**
- 面包屑：Home / PFPs / Anime PFP
- 顶部：H1 + 2~3 句文案 + 作品数
- 筛选条：子标签 chip（带数量）、主色色块（可输 hex）、排序（Trending / Most downloaded / New）、类型（PFP / Banner）
- 瀑布流：手机一屏 2 列 × 10~15 行；hover/长按出「下载」「适配尺寸」
- 页底：相关类目、「找不到喜欢的？生成一张」软入口、FAQ

**标签聚合页 `/tag/<keyword>/`**
- 「工具页就是落地页」：H1 = 关键词；首屏 = 文案 + 该标签聚合图 + 工具区（生成表单 / 编辑器 / 透明图下载器，按标签性质选）
- 必须有独立文案（≥ 150 词）+ FAQ，否则不进白名单

**单图灯箱（在类目页 / tag 页内弹出）**
- 大图 + 圆形预览（模拟 Discord 显示效果）
- 一键尺寸：按平台预设（Discord / Instagram / TikTok / Steam / 原图），具体像素以各平台官方建议为准，上线前核对
- 成套推荐（同 set 的 banner / server icon）、相关图、「生成类似风格」

**制作器 `/discord-pfp-maker/`**
- 标签页 1「Edit」：上传或从图库选图 → 圆形裁剪 → 边框 / 背景 / 装饰 → 导出 Discord 尺寸。纯浏览器端，零成本，无需登录。
- 标签页 2「AI Generate」：选风格 + 主色 + 主题 → 生成。需登录 + 邮箱验证；新用户 2 次免费；账号每日上限；全站每日预算上限，超出暂停免费额度。
- 生成结果默认私有；用户勾选公开后进入审核队列，只作为标签页素材（单图页仍 noindex）。

---

## 7. 现有模板（animeavatar-saas 复制）的处理

| 保留 | 改造 | 移除 / 关闭 |
|---|---|---|
| better-auth 登录、邮箱验证 | 首页与落地页整体换成图库 | 照片转动漫相关落地页（迁为 AI 生成器的一个模式） |
| 积分、支付（需先打通购买） | 生成调用改为 pfp/banner/icon 三种输出 | AI Chats、OpenRouter/Replicate/Fal/Gemini/Kie 设置卡 |
| RBAC 后台、用户管理、生成日志 | 后台新增：图片审核、标签/白名单、批次生成、成套管理 | es/ja/vi/zh 路由（第一阶段） |
| APIMart 余额与成本看板 | 多语言保留 `/pt`，hreflang 改标 `pt-BR` | 模板遗留的 ghost mannequin 等页面残留 |
| R2 存储、i18n 框架 | 品牌：PFPHive、新 logo、新配色 | |

---

## 8. 第一阶段可索引页清单（草案，约 30 页起步，逐步到 60~80）

- `/`、`/banners/`
- 类目：anime, aesthetic, cute, dark, cat, matching, boy, girl, cool, sad（10）
- 标签白名单：dark-anime-pfp, purple-anime-pfp, moody-anime-pfp, black-anime-pfp, pink-anime-pfp, anime-dp, invisible-pfp, aesthetic-anime-pfp, cute-cat-pfp, matching-anime-pfp（10）
- 工具：discord-pfp-maker（第一批）、ai-pfp-generator（第二批）
- 法务与说明：about、contact、privacy、terms、dmca（noindex 与否按惯例，dmca 必须有）

---

## 9. 节点与判断标准

| 时间 | 完成标准 |
|---|---|
| 第 1~2 周 | 规格定稿、视觉定稿、数据表与后台审核页完成、首批图片生产 |
| 第 1~2 月 | 30 → 60~80 个可索引页上线；sitemap（页面 + 图片）提交；制作器上线 |
| 第 2 月起 | pt-BR 版本 |
| 第 3 月 | GSC：≥ 100 词有曝光 → 接 AdSense、扩页、外链 20~40 个引用域；否则先改模板和体验 |
| 第 3 月 | `/maker/` 组合器 |

## 10. 待定

- 域名注册（pfphive.com 或备选）
- 视觉方向（见效果图）
- 已与哥飞核对（2026-11-24）：414 是对手域名级存量，35~75 是新页面进前十的外链量，结论不变；葡语按 ~1.5 万常态；路径 `/pt/` + `pt-BR`；单图用灯箱。
- 首批生产何时开跑（预算上限 $5 / 300 张）
