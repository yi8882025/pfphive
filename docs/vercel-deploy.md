# 第一次用 Vercel 部署（手把手）

整个过程在网页上点，不需要在电脑上装任何东西。大约 30 分钟。

你会用到 3 个网站：

- **GitHub**：代码已经在上面了
- **Turso**（turso.tech）：数据库，免费额度够用
- **Vercel**（vercel.com）：运行网站，免费版就能先跑起来

数据库创建表、设置管理员这两件事，已经写进了部署流程，每次部署会自动执行，你不用手动跑命令。

---

## 第 1 步：把代码合并到 main

Vercel 默认部署 `main` 分支，而新代码目前在 `claude/relaxed-volta-eui3ox` 分支上。

1. 打开 https://github.com/yi8882025/Create-a-Repository/pull/1
2. 拉到最下面，点绿色按钮 **Merge pull request**，再点 **Confirm merge**

（不想自己点，也可以让 Claude 帮你合并。）

## 第 2 步：建数据库（Turso）

1. 打开 https://turso.tech ，点 **Sign up**，选 **Continue with GitHub** 登录
2. 进入后台，点 **Create Database**
   - Name：`yds`（随便起）
   - Location：选离你用户近的，比如美国用户选 `aws-us-east-1`
3. 创建好后进入这个数据库页面，记下两样东西：
   - **URL**：以 `libsql://` 开头的那串，比如 `libsql://yds-你的用户名.aws-us-east-1.turso.io`
   - **Token**：点 **Create Token**（或 Generate Token），权限选 **Read & Write**，有效期选 **Never**，复制生成的长字符串。**这个只显示一次**，先存到记事本里

## 第 3 步：生成一个密钥

打开 https://generate-secret.vercel.app/32 ，页面上会显示一串随机字符，复制下来备用。这是登录系统用的 `AUTH_SECRET`，不要发给别人。

## 第 4 步：在 Vercel 导入项目

1. 打开 https://vercel.com ，点 **Sign Up**，选 **Hobby**（个人免费），用 **Continue with GitHub** 登录
2. 登录后点右上角 **Add New… → Project**
3. 在 "Import Git Repository" 里找到 `Create-a-Repository`，点 **Import**
   - 如果列表里没有：点 **Adjust GitHub App Permissions**，在 GitHub 页面里勾选这个仓库，保存后回到 Vercel
4. 配置页面：
   - **Framework Preset**：会自动识别为 Next.js，不用改
   - **Root Directory**：不用改
   - **Build and Output Settings**：**不要改**（项目里已经写好了部署时要执行的步骤）
5. 展开 **Environment Variables**，一行一行添加下面这些（左边 Key，右边 Value）：

| Key | Value |
|---|---|
| `NEXT_PUBLIC_APP_NAME` | 品牌名，比如 `YDS` |
| `NEXT_PUBLIC_APP_URL` | 先随便填 `https://example.com`，第 5 步再改 |
| `DATABASE_PROVIDER` | `turso` |
| `DATABASE_URL` | 第 2 步的 `libsql://...` |
| `DATABASE_AUTH_TOKEN` | 第 2 步的 Token |
| `AUTH_SECRET` | 第 3 步的随机字符串 |
| `ADMIN_EMAIL` | 你自己要用来登录后台的邮箱 |

公共联系邮箱已在 `src/config/index.ts` 固定为 `hello@ghostmannequintool.com`，与 AUP 的举报地址一致；无需配置 `NEXT_PUBLIC_SUPPORT_EMAIL`，旧值不会替换联系页地址。

   - 如果 `AUTH_SECRET`、`DATABASE_URL`、`DATABASE_AUTH_TOKEN` 被存成了 Config，Vercel 会标 **Needs Attention**（提示改成 Secret）。这只是安全提醒，不影响运行；项目只有你能访问时可以不改

6. 点 **Deploy**，等 2–4 分钟。看到满屏彩纸 🎉 就是成功了

**如果失败：** 点进这次部署，复制 **Build Logs** 最后几十行发给 Claude。

## 第 5 步：把网址填回去

1. 部署成功后，Vercel 会给你一个网址，比如 `https://create-a-repository-xxx.vercel.app`（在项目首页 **Domains** 下面能看到）
2. 进项目 **Settings → Environment Variables**，找到 `NEXT_PUBLIC_APP_URL`，点右边 **⋯ → Edit**，改成这个网址（带 `https://`，结尾不要斜杠），保存
3. 进 **Deployments**，最上面那条点 **⋯ → Redeploy**，再点 **Redeploy**

以 `NEXT_PUBLIC_` 开头的变量改了之后都要 Redeploy 才会生效。

## 第 6 步：注册并成为管理员

1. 打开你的正式网址（`项目名.vercel.app`，不是每次部署都会变的那个带随机字符的地址），点右上角 **Sign In → Sign up**，用 `ADMIN_EMAIL` 里填的那个邮箱注册
2. 回到 Vercel **Deployments**，再 **Redeploy** 一次（部署时会把这个邮箱设为管理员）
3. 打开 `你的网址/admin`，能进去就成功了

## 第 7 步：后台配置

按 `docs/launch-setup.md` 的第 3–8 步做：R2 存储、APIMart、邮箱验证、试用积分、PayPal、统计。

## 第 8 步：绑定正式域名（测通之后再做）

1. Vercel 项目 **Settings → Domains → Add**，输入你的域名，比如 `example.com`
2. Vercel 会告诉你要在域名注册商那里加什么 DNS 记录（通常是一条 A 记录和一条 CNAME），照着加
3. 等几分钟到几小时，状态变绿就生效了
4. 把 `NEXT_PUBLIC_APP_URL` 改成 `https://example.com`，Redeploy
5. 别忘了同步修改：PayPal Webhook 地址、Google 登录回调地址，都换成正式域名

正式域名 `https://www.ghostmannequintool.com` 已在 2026-10-01 绑定。之后生产构建会检查 `NEXT_PUBLIC_APP_URL`：没填，或者填的还是 `*.vercel.app` 地址，构建会直接失败并说明原因，线上继续跑旧版本。旧地址 `create-a-repository.vercel.app` 的页面会自动 308 跳到新域名的同一路径；`/api` 不跳，所以付款回调和登录回调在旧地址上也还能用。

---

## 以后怎么更新网站

代码合并到 `main` 后，Vercel 会自动重新部署，不用做任何事。数据库表结构有变化时，部署过程会自动更新。
