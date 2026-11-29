# 配置 Cloudflare R2 存储（手把手）

需要建 **两个桶**：

| 桶 | 用途 | 公开访问 |
|---|---|---|
| 公开桶，例如 `yds-public` | 头像、后台上传的图片 | 开 |
| 私有桶，例如 `yds-private` | 客户上传的服装照片和生成结果 | **关** |

大约 15 分钟。R2 每月有 10 GB 免费存储，起步阶段基本不花钱，但开通时需要绑定一张银行卡或 PayPal。

---

## 第 1 步：开通 R2

1. 打开 https://dash.cloudflare.com ，注册或登录
2. 左侧菜单点 **R2 Object Storage**（在 "Storage & Databases" 下面）
3. 第一次进入会让你开通 R2：选免费计划，绑定付款方式，确认
4. 开通后，在 R2 首页右侧能看到 **Account ID**（一串 32 位字母数字），复制下来备用

## 第 2 步：建私有桶（放客户照片）

1. R2 首页点 **Create bucket**
2. Bucket name：`yds-private`
3. Location：**Automatic**；Default Storage Class：**Standard**
4. 点 **Create bucket**
5. **不要**开启公开访问。新建的桶默认就是私有的，保持原样即可

### 加 30 天自动删除规则（必须做）

隐私政策承诺了照片 30 天后自动删除，这一步让承诺成真。

1. 进入 `yds-private` 桶 → 顶部 **Settings**
2. 找到 **Object lifecycle rules** → **Add rule**
3. 填写：
   - Rule name：`delete-after-30-days`
   - Apply to：**Prefix**，填 `uploads/apparel/`
   - 勾选 **Delete objects**，时间填 **30 days**
4. 保存

## 第 3 步：建公开桶（放头像等）

1. 再点 **Create bucket**，名字 `yds-public`，其余同上，创建
2. 进入 `yds-public` → **Settings** → 找到 **Public Development URL**（r2.dev 子域名）→ 点 **Enable**，按提示输入 `allow` 确认
3. 复制出现的地址，形如 `https://pub-xxxxxxxx.r2.dev`

以后绑定正式域名时，可以改用 **Custom Domains** 绑一个 `files.你的域名`，更正规。

## 第 4 步：创建 API 密钥

1. 回到 R2 首页，右侧点 **Manage API tokens**（或 **API → Manage API Tokens**）
2. 点 **Create API token**（选 R2 的 Account API token 或 User API token 都可以）
3. 填写：
   - Token name：`yds-website`
   - Permissions：**Object Read & Write**
   - Specify bucket(s)：选 **Apply to specific buckets only**，勾选 `yds-private` 和 `yds-public`
   - TTL：**Forever**
4. 点 **Create API Token**
5. 页面会显示 **Access Key ID** 和 **Secret Access Key**，**只显示一次**，马上复制保存

## 第 5 步：填到网站后台

打开 `https://www.ghostmannequintool.com/admin/settings`，进 **Storage**（存储）标签，找到 R2 这一组：

| 后台字段 | 填什么 |
|---|---|
| Cloudflare Access Key | 第 4 步的 Access Key ID |
| Cloudflare Secret Key | 第 4 步的 Secret Access Key |
| Bucket Name | `yds-public` |
| Upload Path | 留空 |
| **Endpoint** | `https://你的AccountID.r2.cloudflarestorage.com`（**必填**，把第 1 步的 Account ID 填进去） |
| Domain | 第 3 步的 `https://pub-xxxxxxxx.r2.dev`（结尾不要斜杠） |
| **Private Bucket Name** | `yds-private` |

点 **保存**。

## 第 6 步：检查

- 右上角头像 → 个人资料，换一张头像，能正常显示 → 公开桶 OK
- 配好 APIMart 之后（清单第 4 步），在 Ghost Mannequin 页面生成一张图，能看到结果并下载 → 私有桶 OK
- 如果生成时提示上传失败，把后台 Vercel 的 **Logs**（项目顶部 Logs 标签）里带 `apparel upload failed` 的那几行截图发给 Claude
