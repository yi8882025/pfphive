# 本地验收证据 · 2026-11-06

`http-report.json`：通过 `next dev --webpack --hostname localhost --port 3297` 的实际服务核验，共 15 组。九个公开页面 200 / 单一 H1 / canonical；Claid 仅 en、x-default hreflang；zh/es/pt/vi/ja 新页 404；llms/key 200；sitemap 87 条，其中四个小语种仍为原有 24 条，新增对比仅英文一条。

本机 worktree 软链接依赖下，需 `WATCHPACK_POLLING=true CHOKIDAR_USEPOLLING=true` 避免 EMFILE。使用 `--hostname localhost`；`127.0.0.1` 绑定时 Next 的本地 rewrite 到 localhost 曾造成重定向循环，换相同 host 后通过。未改动站点线上重定向逻辑。

```sh
WATCHPACK_POLLING=true CHOKIDAR_USEPOLLING=true DATABASE_URL='' DATABASE_AUTH_TOKEN='' DATABASE_PROVIDER=sqlite NEXT_PUBLIC_APP_URL=https://www.ghostmannequintool.com ./node_modules/.bin/next dev --webpack --hostname localhost --port 3297
UI_BASE_URL=http://localhost:3297 node scripts/verify-geo-http.mjs
```

数据库地址显式置空，只读本地页面，不连接生产数据库。测试没有访问上传/生成接口，也没有执行支付。

浏览器布局验收**未完成**：Playwright 启动本机 Chrome 被环境中止（SIGABRT / EPERM）；备用 CUA 返回 browser access host unavailable。`scripts/verify-geo.cjs` 是待用户在可用浏览器环境重跑的 390/1440px 检查，不能把它当成已通过。页面表格复用现有可横向滚动样式，尚未截图确认。重跑时设置 `UI_BASE_URL=http://localhost:3297`、`PLAYWRIGHT_CORE_PATH` 为本机已安装路径；脚本拒绝非本机 URL、拦截外部浏览器请求并 mock 页面配置 API。

五张上架图片已逐张通过图片查看工具目检：对照完整、文字未裁切、保留来源及完整差异说明。这仅验证材料图片，不等于网页视觉验收。
