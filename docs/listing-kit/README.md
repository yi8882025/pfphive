# 上架与外联准备包

- [copy.md](copy.md)：60/160 英文词数版本、短字段、长描述、六目录适配、maker 与编辑联系草稿。
- [images.json](images.json)：五张 1600×1200 PNG 的来源、完整差异说明与 alt 文案；对应 `images/01-v1.png`、`02-v2.png`、`03-v4.png`、`04-d14g.png`、`05-d15g.png`。
- [listicles.csv](listicles.csv)：10 篇可访问榜单、署名（能确认才填写）、公开邮箱或联系入口、日期、优先级和未联系状态。
- [source-evidence.json](source-evidence.json)：公开 HTTP 来源元数据，区分不可用候选。
- [reddit-templates.md](reddit-templates.md)：四个社区的真实问题回答框架，保留 maker 披露。

图片只对已有公开样例进行等比缩放和排版，无新生成、无修饰产品、无客户照片。脚本 `./node_modules/.bin/tsx scripts/prepare-listing-kit.ts` 可重建。完整原样例记录见 `docs/example-sources.md`、`src/config/apparel-examples-v3.ts` 和 `src/config/apparel-examples.ts`。不要裁掉差异说明后当作保真证据。

榜单多由同类产品运营方发布，有商业立场；收录机会和编辑回复率未知。公开联系入口不等于作者个人邮箱或编辑承诺。未显示署名/个人邮箱时如实标记，不猜姓名和邮箱。GridShot 页面本次 522，已换成另一篇可访问文章。所有材料尚未发布、未投稿、未发送邮件或 Reddit 回复；目录费用和规则在实际提交当天由用户确认。
