# Cloudflare 与 Bing：用户检查步骤

本次没有打开账户、连接服务器或更改 Cloudflare/Bing 配置。以下状态均为待用户确认，不把交接里的 UA 返回 200 当作已验证访问。

## Cloudflare

1. 选择正确站点，打开 Security 下的 Bots / AI Crawl Control（界面名称随套餐变化）。查看当前规则及最近的爬虫请求。
2. 检查是否有规则拦截 OAI-SearchBot、ChatGPT-User、Bingbot。核对 WAF 自定义规则、Bot Fight Mode、AI bot 阻止设置、Managed Challenge 和 rate limit；记录实际命中规则、动作、时间、路径、验证 bot 标识及 Ray ID。
3. 对搜索访问按 Cloudflare 的 verified bot / 官方可验证来源判断，不能仅凭请求自带 UA 放行所有流量，也不要全站关闭 WAF。若需要例外，先定位命中规则，再由用户配置最小范围例外。
4. GPTBot 用于模型训练，是否允许由用户决定；它与 OAI-SearchBot 搜索访问的用途不同。不要为测搜索推荐而自动解除训练爬虫限制。
5. 将实际日期、规则名、动作和匿名化证据存档。修正后同时检查 robots.txt、真实请求事件及源站日志。人工 curl 模拟 UA 只测响应路径，不是验证真爬虫。

官方参考（2026-11-06）：[AI Crawl Control](https://developers.cloudflare.com/ai-crawl-control/)、[OpenAI crawlers](https://platform.openai.com/docs/bots)。本次不运行正式 ChatGPT 推荐测试。

## Bing Webmaster Tools

用户在 [Bing Webmaster Tools](https://www.bing.com/webmasters/) 确认 www 主站域名已验证，Sitemaps 内 `https://www.ghostmannequintool.com/sitemap.xml` 已提交且成功读取，并记录上次抓取时间/错误。未登录核查，因此不宣称已验证或已提交。

已有 IndexNow key 和脚本，见 [indexnow.md](indexnow.md)。IndexNow 不能替代站点验证，也不保证收录。
