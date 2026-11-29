# IndexNow：已存在，不重复实现

2026-11-06 检查仓库已有：

- `public/f59d3c4f209e19fc59af7cb1c845e912.txt`，内容与脚本的 key 一致。这是公开所有权验证 token，不是私有 API 密钥。
- `scripts/indexnow-submit.mjs`：先验证线上 key，再读线上 sitemap，向 IndexNow 提交 URL。

本次未运行该脚本，也未调用推送接口。它是**有副作用的命令**，当前实现推送完整 sitemap（最多 10,000 条），不是只推送变更页；不纳入构建或自动部署钩子。本站目前远小于上限。

后续实际发布由用户另行授权。发布完成且确认线上 key、canonical、sitemap 正确后，由用户运行：

```sh
node scripts/indexnow-submit.mjs https://www.ghostmannequintool.com
```

本次内容变化见 journal，新增 URL 仅 `/compare/claid`；复用既有对比指南。若以后需要严格变更集，应先改脚本支持显式 URL 清单和 dry-run，再接发布流程，不能把当前全站推送误报为变更集推送。HTTP 200/202 仅表明接收/等待验证，不代表收录或推荐。

官方协议：[IndexNow documentation](https://www.indexnow.org/documentation)，2026-11-06 查阅。
