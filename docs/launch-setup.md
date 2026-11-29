# 上线前后台配置清单

按顺序做。每一步做完打勾。后台地址：`https://你的域名/admin/settings`。

## 1–2. 部署、数据库和管理员

按 `docs/vercel-deploy.md` 一步步做：Turso 数据库、Vercel 环境变量、注册管理员账号。建表和设置管理员在每次部署时自动执行，不需要在本地跑命令。

- [ ] 网站能打开
- [ ] 能用管理员账号打开 `/admin`
- [ ] 部署平台是 **Vercel 或 Docker**。不要用 Cloudflare Workers：图片后处理用的 sharp 在 Workers 上跑不了。

## 3. 存储（Cloudflare R2）

按 `docs/r2-setup.md` 做：一个私有桶（客户照片，加 30 天自动删除规则）、一个公开桶（头像），然后在后台 Storage 里填好。

- [ ] 私有桶已建，生命周期规则已加
- [ ] 公开桶已建，r2.dev 地址已开启
- [ ] 后台 Access Key、Secret Key、Bucket Name、**Endpoint**、Domain、Private Bucket Name 都已填写

## 4. AI（APIMart，GPT Image 2.5）

- [ ] 注册 apimart.ai，充值，在 apimart.ai/keys 创建 API Key
- [ ] 后台 **Settings → AI → APIMart**：填 **APIMart API Key**
- [ ] 打开 `/api/apparel/storage-check`（管理员登录状态），看到「apimart key：Key 可用，余额 $…」
- [ ] 价格：每张图实际花费由 APIMart 返回并记进后台毛利列；`src/config/apparel.ts` 里的 $0.0085 只是生成开始时的估计（`gpt-image-2.5-ext` sunburst 1K，2026-10-02 实测）
- fal 已不再使用，后台 Fal 设置可以留空

### APIMart 每日余额提醒

- [ ] 在 Vercel 项目的 **Settings → Environment Variables** 新增生产环境的 `CRON_SECRET`（随机字符串，建议至少 16 位），保存后重新部署。不要填写到前端公开环境变量，也不要提交进仓库。
- [ ] 后台 **Settings → AI → APIMart** 填「余额提醒收件邮箱」，并确认 Resend 已配置。邮箱默认空，表示不发送提醒。
- [ ] 「余额提醒阈值（美元）」默认 `5`，可按需调整。余额低于阈值、Key 无效或网络查询失败时发送提醒；查询失败显示余额未知，不视为 $0。

`/api/cron/apimart-balance` 每天按 UTC `0 1 * * *` 执行（北京时间上午 9 点附近，Hobby 的每日任务可能在该小时内执行）。Vercel 自动携带 `Authorization: Bearer <CRON_SECRET>`；未配置、缺少或错误的 secret 都返回 401。

余额 Key 优先读取 `APIMART_API_KEY` 环境变量，未设置时直接读数据库最新 `apimart_api_key`。低余额邮件包括美元、约人民币、基础／标准档可生成张数估算与充值链接 `https://apimart.ai`。后台 API Key 及邮件凭据不会出现在 Cron 响应或邮件正文中。

低余额与查询失败共享同一个北京时间日期的提醒名额，数据库唯一记录防止重启、并发或多个实例重复发送。名额在发送前占用；邮件发送失败或投递状态不确定时当天不重试，以免重复轰炸，可在 Vercel 日志中检查 HTTP 503。此功能复用现有 config 表，无需新增数据库 migration。

参考：[Vercel Cron 安全校验与执行管理](https://vercel.com/docs/cron-jobs/manage-cron-jobs)。

## 5. 登录和邮箱验证

后台 **Settings → Email → Resend**：

- [ ] 注册 Resend，验证你的发信域名
- [ ] 填 **Resend API Key** 和 **Sender Email**（例如 `noreply@你的域名`）

后台 **Settings → Auth**：

- [ ] **Email Auth Enabled**：开
- [ ] **Email Verification Enabled**：**开**（不开的话，邮箱注册用户永远拿不到试用积分）
- [ ] Google 登录（推荐，谷歌用户注册即到账试用积分）：在 Google Cloud Console 建 OAuth 客户端，回调地址填 `https://你的域名/api/auth/callback/google`，然后填 **Google Client ID / Secret**

## 6. 试用积分

后台 **Settings → General → Credit**：

- [ ] **Initial Credits Enabled**：开
- [ ] **Initial Credits Amount**：建议 `3`（3 张图）
- [ ] **Initial Credits Valid Days**：建议 `30`
- [ ] **Initial Credits Description**：`Free trial credits`

说明：试用积分只在邮箱验证后发放，每个账号只发一次。

## 7. 支付（PayPal）

在 PayPal Developer（developer.paypal.com）：

- [ ] 先建 **Sandbox** 应用测试，拿到 Client ID / Secret
- [ ] 添加 Webhook，地址：`https://你的域名/api/payment/notify/paypal`，事件勾选 `CHECKOUT.ORDER.APPROVED`、`CHECKOUT.ORDER.COMPLETED`、`PAYMENT.CAPTURE.COMPLETED`、`PAYMENT.CAPTURE.DENIED`、`PAYMENT.CAPTURE.REFUNDED`，记下 Webhook ID

后台 **Settings → Payment**：

| 设置 | 填什么 |
|---|---|
| **Default Payment Provider** | `paypal` |
| Select Payment Enabled | 关（只有 PayPal，不用弹选择框） |
| Paypal Enabled | 开 |
| Paypal Environment | 测试时 `Sandbox`，上线改 `Production` |
| Paypal Client ID / Secret / Webhook ID | 上一步的值 |

- [ ] Sandbox 下完整买一次：积分到账、`/admin/payments` 能看到订单
- [ ] 切到 Production，换成正式应用的 Client ID / Secret / Webhook ID，用真卡买一次最小包（$4.99）确认

积分包价格在 `src/config/locale/messages/en/pages/pricing.json` 里改（`price`、`amount` 单位是美分、`credits`）。

## 8. 统计（可选但建议）

后台 **Settings → Analytics**：

- [ ] 填 **Google Analytics ID**（或 Plausible）
- [ ] 网站已埋点：`upload_selected`、`generate_clicked`、`generate_succeeded`、`generate_failed`、`download_clicked`、`try_again_clicked`、`checkout_clicked`、`sign_in_prompted`

## 9. 真实案例图（上线前必须）

- [ ] 按规格 §4 拍/生成 14 组（G1–G8、F1–F6），输出图用线上流程原图，不修图
- [ ] 放进 `public/examples/`，例如 `g1-before.jpg`、`g1-after.jpg`
- [ ] 在 `src/config/apparel-examples.ts` 对应条目里加 `before`、`after`（例如 `'/examples/g1-before.jpg'`），以及图片真实的 `width`、`height`
- [ ] 填好后：首页首屏自动换成真实对比图，"Real Before and After Examples" 自动出现

## 10. 验收（规格 §7）

- [ ] 每种输入类型至少跑 10 张测试图：颜色、印花、logo 不变；没有残留假人/衣架；Flat Lay 的 Worn 结果里没有人
- [ ] 故意制造失败（比如传一张非服装图），确认积分退回
- [ ] 换一个账号访问别人的下载链接 `/api/apparel/download?id=...`，确认返回 404
- [ ] 手机 Safari 和 Chrome：从相册上传 → 生成 → 下载
- [ ] `/admin/ai-tasks` 能看到 API 成本、毛利、耗时、分辨率
- [ ] 查看 `https://你的域名/sitemap.xml` 有 8 个页面；访问 www 版本会 301 到正式域名
- [ ] Search Console 提交 sitemap
