# V3 案例本地交付 · 2026-11-06

本次只在 `/private/tmp/ghost-cases-v3-20261106` 的 `codex/cases-v3-20261106` 工作；基线为 `27dc181`。停在本地提交，交由 Claude 验收后再决定是否上线。

## 范围

新增 V1–V8：3 件挂拍、3 件平铺、2 件人台照片，均为 AI 生成样衣；每件固定一张原图。结果使用项目的 `buildPrompt()`、`startImageEdit(..., 'standard')` 与未修改的 `processResult()`。V7 蕾丝为保留缺陷的边界案例。未调用线上站点或使用线上账号积分。

基线实际有 104 组旧案例（交接写 103），已按完整对象比对保留。旧图片、案例视频、二维码传图代码和六语 apparel.json 原样保留；sitemap-lastmod.json 按交接要求重新生成。

现有 /examples 添加批次筛选，首页原案例区加入4件代表样衣，幽灵模特工具页原案例区加入8件。沿用 ExamplePair 和 ExampleViewer，不新增营销页。全图 WebP 1024×1024；每件2张配对细节裁切 WebP 640×640（输入与输出各一张，来自对应全尺寸文件），明确分辨率。细节裁切不是重新生成或手工修图。每张新卡展示输入类型、工具设置、Standard 2K、选中尝试/实际总次数、AI 样衣声明与六语差异说明。

## 生成与费用

以 APIMart 返回 cost 为准；实际 1K 原图 $0.0085 / 张，2K 结果 $0.03 / 张，交接的 $0.014 已过时。逐次记录见下表与 docs/example-sources.md。完整供应商字节、原图、结果和日志只放 .examples-cache/v3，未提交。

## 验证和边界

本地浏览器为无头 Chrome，覆盖交接要求的4个路由×4种宽度，并扩展西/葡/越/日320px、首页中英320/1440。布局检查模拟匿名读接口并拦截外部请求；桌面工具页自动发出的扫码配对请求也被测试层拦截，没有创建实际配对、生成、付款或账号操作。不是手机真机测试。

自动校验固定原图 SHA-256、生产 buildPrompt 逐字一致、模型/版本/2K设置、原有104条对象、未修改的后处理逐字节一致、每件尝试上限、真实成本、32张 WebP 尺寸与六语文案。

网络中断均保存证据：一次沙箱DNS失败没有发送到供应商；V3/V5图片下载超时后恢复原任务；V4重复远程下载中止后改用已保存的相同原始字节。没有额外生成尝试。前3组已验证本地字节输入与直接远程下载的 processResult 产物逐字节一致。

未验证：生产部署后的页面、扫码上传发布顺序、真实支付、真实用户衣服、图案文字保留能力（本批没有文字设计）、未展示部位与实物颜色。六语已检查完整性与用语，未经过各语种母语编辑逐句审校。Claude 尚未验收。

## 可重复执行

- 生成：scripts/make-examples-v3.ts（显式授权开关、并发锁、提交前落盘、未知费用阻断、$0.90停止、总额$1）。不需要再次调用；继续运行会跳过已生成的样衣/结果。
- WebP 与裁切：node scripts/prepare-examples-v3.cjs publish（离线）。
- 数据验收：node --import tsx scripts/verify-examples-v3-data.ts（离线）。
- 页面验收：PLAYWRIGHT_CORE_PATH=<本机路径> node scripts/verify-examples-v3.cjs（仅localhost）。

## 维护

隔离副本 .rankup/INDEX.md 指向本交付和下一步验收。主工作区及其接力未改动；11月4日叫停批次未恢复、素材未复用。新生成与验收脚本留在本分支，后续不用重写。

## 每件素材与差异

以下网页素材均相对本副本根目录。每件结果选第 1 次，共尝试 1 次；原图 $0.0085，结果 $0.0300，每件合计 $0.0385。8 件总计 **$0.3080**。

| 案例                | 原图路径                           | 结果路径                           | 差异说明                                                                                                                                                                                                                       |
| ------------------- | ---------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| V1 鼠尾草绿连帽卫衣 | `public/examples/v3/v1-input.webp` | `public/examples/v3/v1-ghost.webp` | 衣架已去除。帽口变宽，帽内褶皱经过重建；抽绳结变大，口袋轮廓、袖口和衣身褶皱都有变化。绿色略亮，布料纹理更柔和。两图均看不到可读的标签或文字。                                                                                 |
| V2 白色棉衬衫       | `public/examples/v3/v2-input.webp` | `public/examples/v3/v2-ghost.webp` | 白色衣架已去除，衬衫看起来更冷白、更亮。领口更敞开，后领内侧的空白贴片尺寸有变化；胸袋、下摆弧度和袖部褶皱也有改变。正面可见的六颗纽扣仍在，但间距变化。仅凭这两张图无法确认细微织纹是否准确保留。                             |
| V3 蓝色直筒牛仔裤   | `public/examples/v3/v3-input.webp` | `public/examples/v3/v3-ghost.webp` | 裤型变得更窄、更直，臀部和小腿处尤其明显。腰头开口经过重建，口袋曲线、裤耳、缝线和水洗浅色区域都有变化。铜色纽扣细节更简化，牛仔纹理也有改变。没有可读的品牌文字，无法评估标签保留情况。                                       |
| V4 几何印花 T 恤    | `public/examples/v3/v4-input.webp` | `public/examples/v3/v4-ghost.webp` | 三种图形的左右顺序保留，但间距、比例和胸前位置有变化，矩形边缘略有弯曲，印花颜色更浓。领口开口经过重建，衣身收窄，袖子、下摆和褶皱都有改变。布料纹理更平滑；图中没有文字，无法评估文字保留能力。                               |
| V5 绞花针织毛衣     | `public/examples/v3/v5-input.webp` | `public/examples/v3/v5-ghost.webp` | 人台和支架已去除。绞花样式仍可辨认，但绞花形状、针距、袖子蓬松程度和下摆上方的堆褶都有变化。奶油色更亮，针织纹理更突出。被人台遮住的后领内侧经过重建，结果没有可见标签；原图看不到的部分无法核实。                             |
| V6 陶土色系带连衣裙 | `public/examples/v3/v6-input.webp` | `public/examples/v3/v6-ghost.webp` | 人台和支架已去除。原先被遮挡的后领区域补出了布料，V 领轮廓也有变化。腰带结、垂带、腰部褶皱和下摆弧度改变，陶土色更亮、更偏橙，亚麻纹理经过重绘。原图看不到领标，无法确认结果中没有领标是否符合原样。                           |
| V7 半透明蕾丝上衣   | `public/examples/v3/v7-input.webp` | `public/examples/v3/v7-ghost.webp` | 难例：衣架已去除，但花朵排列、网眼和波浪边经过重绘，领口、袖子、腰身与褶皱都有改变。象牙白更亮，部分蕾丝看起来更密；两图背景不同，无法可靠判断透光率。这个结果不适合用作蕾丝花纹或透明程度的精确参考。两图均看不到标签或文字。 |
| V8 酒红色百褶裙     | `public/examples/v3/v8-input.webp` | `public/examples/v3/v8-ghost.webp` | 平铺腰头被改成有开口的圆弧腰围。褶裥间距和走向更规整，几处大折痕消失，裙型和下摆也有变化。酒红色看起来更深，布料高光与纹理发生改变。腰头内侧经过重建；原图看不到的标签或扣合结构无法核实。                                     |

每件的全尺寸原图为 `.examples-cache/v3/Vn-input-1.jpg`，全尺寸结果为 `.examples-cache/v3/Vn-ghost-1.jpg`（n=1–8）；原始供应商字节为同名前缀 `*-provider.bin`。放大对照为 `public/examples/v3/vn-input-detail.webp` 和 `vn-ghost-detail.webp`。完整逐件索引、尺寸、裁切坐标见 [assets.json](assets.json)。每次调用价格见 [来源记录](../../example-sources.md#v1v8-standard-2k-sample-garments-2026-11-06)。

日志：`.examples-cache/v3/calls.json`、`events.jsonl`。共17条调用账目，其中16条为供应商成功出图，另1条为未发送的沙箱DNS失败；没有付费失败或重试出图。仅网络读取曾重试。

## 验收结果与截图

- `next build --webpack`：通过。日志 `.examples-cache/v3/build.log`。只执行构建，未运行 vercel-build 或数据库迁移。
- `pnpm --config.verify-deps-before-run=false exec tsc --noEmit -p .`：通过。复用现有 node_modules 的只读符号链接，关闭新版 pnpm 执行前自动安装检查，未更改锁文件。日志 `.examples-cache/v3/typecheck.log`。
- 预算安全检查：3/3 通过；未知费用阻断、0.90停止、实际费用累计。
- 素材/流程核验：[data-report.json](data-report.json)，8件/16次/$0.308；固定原图、真实提示词与2K设置、后处理字节、104组旧案例、六语文案及尺寸均通过。
- 浏览器：[browser-report.json](browser-report.json)，28/28，全部HTTP 200、零页面/控制台错误、零坏资源、零横向溢出。新批次8组/历史104组筛选、全屏开关/焦点恢复通过。扫码配对请求仅在桌面被本地测试层拦截，未测试扫码传图链路。
- 已目视审核8件全图和细节对照，以及指定4路由×4宽度截图；新例在桌面占两列，保留足够图片面积，手机单列。V7难例警示实际可见。
- finesse 静态检查对 gallery 报出的“缺少 reduced-motion”是误报：它把用于关闭弹层后恢复焦点的单次 requestAnimationFrame 当作持续动画；组件已有 useReducedMotion() 和 duration=0，浏览器也用 reducedMotion=reduce 验收。组件沿用原站样式，未新增页面设计轮换标记。

截图总目录：`/private/tmp/ghost-cases-v3-20261106/.examples-cache/v3/qa/`；全部文件路径见 [screenshots.json](screenshots.json)。

| 路由                | 宽度   | 案例区截图文件                       |
| ------------------- | ------ | ------------------------------------ |
| /examples           | 320px  | `_examples-320-cases.png`            |
| /examples           | 390px  | `_examples-390-cases.png`            |
| /examples           | 768px  | `_examples-768-cases.png`            |
| /examples           | 1440px | `_examples-1440-cases.png`           |
| /zh/examples        | 320px  | `_zh_examples-320-cases.png`         |
| /zh/examples        | 390px  | `_zh_examples-390-cases.png`         |
| /zh/examples        | 768px  | `_zh_examples-768-cases.png`         |
| /zh/examples        | 1440px | `_zh_examples-1440-cases.png`        |
| /ghost-mannequin    | 320px  | `_ghost-mannequin-320-cases.png`     |
| /ghost-mannequin    | 390px  | `_ghost-mannequin-390-cases.png`     |
| /ghost-mannequin    | 768px  | `_ghost-mannequin-768-cases.png`     |
| /ghost-mannequin    | 1440px | `_ghost-mannequin-1440-cases.png`    |
| /zh/ghost-mannequin | 320px  | `_zh_ghost-mannequin-320-cases.png`  |
| /zh/ghost-mannequin | 390px  | `_zh_ghost-mannequin-390-cases.png`  |
| /zh/ghost-mannequin | 768px  | `_zh_ghost-mannequin-768-cases.png`  |
| /zh/ghost-mannequin | 1440px | `_zh_ghost-mannequin-1440-cases.png` |

同目录还保存 `*-top.png`（首屏）、`*-v3-full.png`（新批次完整页）、`*-viewer.png`（全屏查看）、`*-lace.png`（蕾丝难例）和4张 `*-review-sheet.png`（四宽度目视复查拼图）。所有截图均为本地无头Chrome截图，不是生产或真机截图。

[8组样衣总览](contact-sheet.webp)。全尺寸图片和调用日志按要求不提交 Git，Claude 验收时请保留本隔离副本的 `.examples-cache/v3/`。

本地预览验收后关闭；若需重新打开，在本目录使用 `PORT=3296 HOSTNAME=localhost NEXT_PUBLIC_APP_URL=http://localhost:3296 AUTH_SECRET=local-cases-v3-preview-only node .next/standalone/server.js`。`public` 与 `.next/static` 已在 standalone 中链接到本副本；监听和访问都用 localhost，避免本地 rewrite 回环。
