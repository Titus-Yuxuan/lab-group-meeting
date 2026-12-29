# 部署与上线教程（DEPLOY）

按以下 4 步即可把本项目部署到 GitHub Pages 并投入课题组使用。

---

## 第 1 步：创建 GitHub 仓库并修改配置

1. 在 GitHub（个人或课题组 Organization）新建一个 **Public** 仓库，例如 `lab-group-meeting`。
2. 打开根目录 `site.config.mjs`，更新以下两项：

```js
repoUrl: 'https://github.com/<你的组织或用户名>/<你的仓库名>',
base: '/<你的仓库名>/',   // 若使用 <org>.github.io 根站或自定义域名，改为 '/'
```

3. 按需修改 `site.config.mjs` 中的课题组名称、研究方向，以及 `data/*.json` 中的成员、日程、论文和资源数据。
4. （可选）删除 `reports/2026/` 下的示例汇报文件夹，或保留作为组员提交参考。

## 第 2 步：推送代码到 GitHub

在项目根目录执行：

```bash
git init -b main
git add .
git commit -m "chore: initialize lab group meeting site"
git remote add origin https://github.com/<你的组织或用户名>/<你的仓库名>.git
git push -u origin main
```

## 第 3 步：开启 GitHub Pages 与分支保护

### 开启 Pages（只需一次）
1. 进入仓库 **Settings → Pages**；
2. 在 **Build and deployment → Source** 下拉框中选择 **GitHub Actions**；
3. 前往仓库 **Actions** 标签页，等待 `Build & Deploy Site` 工作流跑完（首次安装 LibreOffice 与字体约需 1–2 分钟，后续命中缓存会快很多）；
4. 完成后即可访问 `https://<你的组织或用户名>.github.io/<你的仓库名>/`！

### 推荐：开启 `main` 分支保护（配合 PR 审核）
1. 进入 **Settings → Branches → Add branch protection rule**；
2. 分支名填 `main`；
3. 勾选 **Require a pull request before merging**；
4. 勾选 **Require status checks to pass before merging**，并搜索选中 `validate`（来自 `PR Report Check`）；
5. 保存后，所有组员都必须通过 PR 且自动检查通过，由管理员点击 Merge 才会更新主站。

## 第 4 步：日后切换为私有模式（可选）

### 方案 A：GitHub Pro / Team / Enterprise 私有 Pages
1. 在 **Settings → General → Danger Zone** 将仓库改为 **Private**；
2. 在 **Settings → Secrets and variables → Actions → Variables** 新增变量 `PRIVATE_MODE = true`；
3. 重新运行 `Build & Deploy Site`，站点将自动启用 `noindex` 并隐藏外部仓库跳转入口。

### 方案 B：免费版 GitHub 私有库 + 校内服务器 / 鉴权平台
免费版 GitHub 私有库不支持 Pages，可按如下方式零成本私有化部署：
1. 在 **Settings → Secrets and variables → Actions → Variables** 新增：
   - `PRIVATE_MODE = true`
   - `SKIP_PAGES_DEPLOY = true`
   - `SITE_BASE = /`（如部署在子路径则填 `/子路径/`）
2. 每次合并 `main` 后，Actions 会自动构建并产出 `site-dist-private` 压缩包 Artifact（或你在本地执行 `PRIVATE_MODE=true SITE_BASE=/ npm run build`）；
3. 将 `docs/.vitepress/dist/` 部署到校内服务器（Nginx + 校园网 IP / Basic Auth）或 Cloudflare Pages + Access 等带登录鉴权的托管平台。
