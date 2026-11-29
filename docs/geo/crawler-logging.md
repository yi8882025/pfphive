# 爬虫日志：由用户执行的配置说明

本次只提供材料，未连接服务器、未修改 OpenResty/nginx。模板见 [crawler-access.conf](crawler-access.conf)，汇总脚本见 [summarize-crawlers.mjs](summarize-crawlers.mjs)。记录 UA 自称的 bot，不代表已验证爬虫身份，也不能证明 AI 引用了页面。

1. 在 1Panel 中导出本站 OpenResty 配置备份，找到真实 `http {}`、本站 `server {}`、各 `location {}` 和宿主机日志挂载路径。不要覆盖其他站配置。
2. 将模板里的两个 `map` 和 `log_format` 放在 `http {}`；仅在本站有效的 `server {}` 把 `access_log off;` 替换成模板末尾的 `access_log ... if=$geo_loggable;`。若 location 内有 `access_log off`，相应请求仍不会记录，逐处判断。确认运行用户可写目录。
3. 在实际容器内运行 `nginx -t`（1Panel 的 OpenResty 路径可能不同），通过后再由用户 reload；失败则恢复备份，不 reload。不要仅凭模板测试成功就认为生产生效。
4. 用户可用 `curl -A 'OAI-SearchBot' -I https://www.ghostmannequintool.com/` 产生一条自测，再用普通 UA 重复。检查只有第一条进入专用日志，且没有 IP、query、Cookie 或原始 referrer。自测 UA 不代表真实机器人能穿过 Cloudflare。
5. 轮转用宿主机 logrotate 或容器已有机制，以下模板必须替换路径和 reopen 命令；不要两个轮转器同时操作同一日志。日志按服务器 `$time_iso8601` 的时区分日，建议固定 UTC，记录实际设置。

```conf
/ACTUAL/HOST/MOUNT/ghost-geo-crawlers.jsonl {
    daily
    rotate 30
    maxage 30
    missingok
    notifempty
    compress
    delaycompress
    dateext
    dateformat -%Y%m%d
    create 0640 ACTUAL_NGINX_USER ACTUAL_LOG_GROUP
    sharedscripts
    postrotate
        # Replace with the actual container name / executable; reopen, not restart:
        docker exec ACTUAL_OPENRESTY_CONTAINER nginx -s reopen
    endscript
}
```

先 `logrotate -d <配置文件>` 预览，再在维护窗口验证轮转与 reopen，确认新请求写入新文件。每日运行轮转，保留约 30 个日文件；`maxage` 在轮转发生时检查，停流量时应由用户定期清理超过 30 天的归档。当前活动文件也要轮转；不要仅按文件数量宣称严格 30 天删除。若要求严格按时间保留，另设每日只针对本目录本日志归档的过期清理，并先 dry-run 列出待清理文件。

将日志复制到本地后汇总（不要重复传入同一份归档）：

```sh
node docs/geo/summarize-crawlers.mjs /path/crawlers.jsonl /path/crawlers-20261105.jsonl.gz > daily.csv
```

CSV 分为日期、bot、路径、请求数、2xx、3xx、401/403/429、404、5xx、其他。损坏行写 stderr，退出码 2；输入打不开则失败。路径仍可能包含业务标识，应限制日志阅读权限，不对外发布原日志。CDN 缓存命中可能不抵达源站：无日志不能证明无抓取，应同时检查 Cloudflare 事件。

官方参考（2026-11-06 查阅）：[nginx log module](https://nginx.org/en/docs/http/ngx_http_log_module.html)、[map module](https://nginx.org/en/docs/http/ngx_http_map_module.html)。

## 严格到期清理的用户命令模板

以下仅供用户核对后安排每日运行。日志目录必须专用于本站，归档名必须匹配上面的 dateformat；不匹配时先改模板。先执行 `-print` 核对清单，确认无误后才由用户将同一命令末尾改为 `-delete`。本次两条都未执行。

```sh
find /ACTUAL/HOST/MOUNT -maxdepth 1 -type f -name 'ghost-geo-crawlers.jsonl-????????*' -mtime +29 -print
```

每日轮转再清理可将归档保留控制在约 30 天（受每日执行时刻影响）。若监管要求精确到每条请求的小时级 30 天，则应按日志时间分区并更频繁清理，不能仅用文件 mtime 达到该要求。
