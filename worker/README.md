# Cloudflare Worker 网页直接提交中转部署指南

部署本 Worker 后，组员只需访问课题组网页的 **`/submit`** 页面，填写标题/姓名/日期、拖入 `.html` / `.pdf` / `.pptx` / `.docx` / `.md` 文件并输入**课题组口令**即可提交——**无需 GitHub 账号，也无需知道或访问 GitHub 仓库地址**。

全程使用 Cloudflare Workers 免费套餐（每天 10 万次请求，足够课题组长期免费使用）。

---

## 第 1 步：创建一个最小权限的 Fine-grained GitHub Token

1. 打开 GitHub：**Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**；
2. **Token name**：`lab-report-submit-worker`；
3. **Repository access**：选择 **`Only select repositories`** → 勾选 `Titus-Yuxuan/lab-group-meeting`；
4. **Permissions → Repository permissions**：
   - **Contents**：`Read and write`
   - **Pull requests**：`Read and write`
   - （其他权限全部保持 `No access`！）
5. 生成并复制 Token（格式 `github_pat_...`，只显示一次，切勿发到群里或写入前端代码）。

## 第 2 步：部署 Cloudflare Worker（约 2 分钟）

```bash
cd /Users/cyans/papaer/lab-group-meeting/worker

# 1. 登录 Cloudflare（会弹出浏览器授权）
npx wrangler login

# 2. 加密写入两个服务端 Secret（绝不暴露给前端！）
npx wrangler secret put GITHUB_TOKEN      # 粘贴第 1 步创建的 Fine-grained Token
npx wrangler secret put SUBMIT_PASSCODE   # 设置一个只有课题组成员知道的提交口令

# 3. 发布 Worker
npx wrangler deploy
```

部署完成后，终端会打印一个 HTTPS 地址，例如：

```text
https://lab-report-submit-worker.<你的子域名>.workers.dev
```

## 第 3 步：把 Worker 地址填入前端配置

打开仓库根目录的 `site.config.mjs`，填入上一步的地址：

```js
submission: {
  enabled: true,
  endpoint: 'https://lab-report-submit-worker.<你的子域名>.workers.dev',
  maxTotalMB: 25,
  maxFileMB: 25,
},
```

*(也可以不写进代码，直接在 GitHub 仓库 `Settings → Secrets and variables → Actions → Variables` 中新增变量 `SUBMIT_ENDPOINT` 填入该地址。)*

推送 `main` 分支后等待 Actions 自动部署，组员打开 `https://titus-yuxuan.github.io/lab-group-meeting/submit` 即可直接在网页提交！

## 可选开关

- **不想审核、提交后立刻上线**：在 `wrangler.toml` 中把 `AUTO_MERGE = "false"` 改为 `"true"`，重新执行 `npx wrangler deploy`。
- **更换口令**：随时执行 `npx wrangler secret put SUBMIT_PASSCODE` 立即生效，无需重发前端。
- **体积说明**：受 Cloudflare Worker 免费版内存限制，网页单次提交总大小上限默认 **25 MB**；大于 25 MB 的材料请压缩或放网盘链接填写在「参考链接」栏。
