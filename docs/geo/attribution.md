# AI 来源与转化口径

首次落地的 `utm_source` 优先于外部 referrer。明确 AI 别名统一为 `chatgpt.com`、`perplexity.ai`、`copilot`、`gemini`；不把普通 Google/Bing 搜索或相似恶意域名算作 AI。只记录规范化来源和页面路径，不保存 referrer query。沿用现有 `utm_source` 30 天 cookie、visit 事件、注册 user.utmSource，登录回访与后续广告不覆盖首次记录。缺少 referrer 为 `direct_or_unknown`，不能反推真实直接访问。

后台 `/admin` 增加「AI 首次来源归因」：注册窗口内的注册人数，以及这些用户截至查询时有正式环境 paid 订单且有 paidAt 的去重人数。不要求先完成生成；多个订单只计一人，已退款订单、test/sandbox/环境未知订单不算。历史明确别名合并，不改历史原始记录。时间窗口是**注册 cohort**，不是本月支付活动。归因 cookie 可由客户端伪造、清除或被浏览器阻止，跨设备和无 referrer 的 App 跳转无法可靠归因；这是观测口径，不是 AI 推荐次数或因果证明。

## Plausible Goals：用户操作

注册仅由新用户创建标记触发 `sign_up`（Google 回调也适用）；重复登录不触发。购买 `purchase` 只在认证且验证归属的支付状态接口确认正式 paid 后上报，不信任 query 参数。GA 与 Plausible 使用独立 cookie/去重命名空间，互不消费对方标记。Plausible 不发送用户 ID、邮箱或订单编号，购买只发送 value/currency。内部/QA 排除规则沿用现有实现。广告拦截、关闭页面或网络错误会导致客户端少报，以后台订单账为准。

1. 用户打开 Plausible 的本站 Settings → Goals → Add goal → Custom event，按大小写创建 `sign_up` 与 `purchase`。
2. 核对后台 plausible_domain / plausible_src 已配置，脚本支持 custom events（旧式手动脚本需使用支持 custom-events 的版本；新版用该站生成的官方安装片段）。本次未修改后台。
3. 后续上线后用受控测试账号核对新注册一次、重复登录零次；支付只在用户另外授权的真实交易中验收。不得为了验证 Goal 自动付费。测试环境支付不应上报。
4. 记录事件是否收到、source 是否可见。Goal 配置完成不会追溯补齐历史事件。

官方参考：[Custom event goals](https://plausible.io/docs/custom-event-goals)，2026-11-06 查阅。当前仅代码与本地 fixture 验证，后台 Goal 创建和线上上报仍待用户操作。
