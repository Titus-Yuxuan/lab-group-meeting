# 课题组组会汇报 GitHub 主页模板

基于 **React 19 + Tailwind CSS v4 + 原版 `bilalgursen/liquid-glass` WebGL2 组件库** 构建的**暖纸白学术期刊风**课题组主页与组会汇报归档系统，支持中英双语切换、PR 审核校验、多格式文件（`pdf` / `pptx` / `docx` / `md` / `html`）在线预览与下载，以及可随时切换的私有模式开关。

## ✨ 核心特性

- **多格式在线预览与下载**：
  - `.pdf`：站内内嵌预览 + 新窗口全屏打开 + 下载
  - `.pptx` / `.docx`：GitHub Actions 使用 **LibreOffice + 中文字体**自动转 PDF 预览（带 SHA-256 增量缓存，不占仓库体积），原文件保留供下载
  - `.md`：排版渲染预览（支持表格、代码、引用、相对路径图片）
  - `.html`：独立沙箱 `iframe` 安全运行交互式报告 + 全屏打开 + 下载
- **零手动维护索引**：每次构建自动扫描 `reports/YYYY/YYYY-MM/...` 与 `data/*.json`，自动生成归档列表、筛选标签、成员个人页与动态路由。
- **PR 自动校验门禁**：检查路径规范、文件格式、垃圾文件与体积（25 MB 提醒 / 50 MB 拦截），自动在 PR 下回复中文检查报告。
- **一键配置与私有开关**：所有品牌信息、路径与 `privateMode` 开关集中在 `site.config.mjs`。
- **完整课题组板块**：首页概览、汇报多维筛选检索、成员与个人归档、组会日程、论文发表（支持 BibTeX 复制）、常用资源链接、图文提交流程。
- **中英双语 & 亮/暗色模式**：现代极简文档风，低饱和配色，内置本地全文搜索。

## 🚀 本地运行

需要 Node.js **20+**（推荐 22 LTS）：

```bash
npm install
npm run dev       # 自动扫描索引并启动本地预览
npm run build     # 生成完整静态站点至 docs/.vitepress/dist
npm run validate:all  # 本地校验全部汇报目录与 JSON
```

> 说明：本地未安装 LibreOffice 时，`.pptx`/`.docx` 会跳过转换并给出友好提示，原文件仍可下载；推送至 GitHub 后由 Actions 自动转换并缓存预览 PDF。

## ⚙️ 快速定制

1. 修改 [site.config.mjs](site.config.mjs)：课题组名称、所属单位、研究方向、`repoUrl`、`base` 路径、`privateMode` 等。
2. 修改 `data/` 下的四个 JSON 文件：
   - `data/members.json`：课题组成员名单
   - `data/schedule.json`：组会日程与排班表
   - `data/publications.json`：科研成果 / 论文列表
   - `data/resources.json`：常用资源链接
3. 查看 [DEPLOY.md](DEPLOY.md) 完成从零创建 GitHub 仓库到 GitHub Pages 自动上线。

## 📁 主要目录

- `reports/YYYY/YYYY-MM/YYYY-MM-DD-汇报人-主题/`：组员汇报提交主目录
- `scripts/`：Office 转换、索引构建、资源复制与 PR 校验脚本
- `docs/`：VitePress 站点源码、双语页面与自定义 Vue 组件
- `.github/workflows/`：PR 检查与 Pages 自动部署工作流

## 🔒 私有模式开关（`privateMode`）

可以通过以下任一方式开启：
- 在 `site.config.mjs` 中将 `privateMode` 设为 `true`；
- 或在 GitHub 仓库 `Settings → Secrets and variables → Actions → Variables` 中新增 `PRIVATE_MODE=true`。

开启后自动添加 `noindex, nofollow`、隐藏外部仓库跳转/编辑链接并显示「内部资料」角标。

> **注意**：免费版 GitHub 账号不支持为 `Private` 仓库开启 GitHub Pages。切换为私有仓库后，请参考 [DEPLOY.md](DEPLOY.md) 中的私有化部署方案（GitHub Pro/Team Pages、校内服务器 Nginx 或 Cloudflare Access）。

## 液态玻璃主题

主题仍使用 Vue 3 和 VitePress。运行 `npm run dev` 可在终端显示的地址预览中英文页面。主题代码位于 `docs/.vitepress/theme/`。

- 导航、组会日程和归档标签使用 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass/tree/64e81488d06060c6e5d3a4625a25d8fcf31afc0b) 的选项卡运动模型和弹簧计算。Vue 绑定在 `glass/lens.ts`，保留原有链接、下拉菜单和按钮行为。
- 首页统计栏、按钮及选中项透镜使用 [Liquid Glass React](https://github.com/rdev/liquid-glass-react/tree/ac48eab18d1f7f444ae30002d240cae29c863a21) 的着色器贴图生成器和改写为 Vue 的 RGB 分通道折射滤镜。滤镜在 `glass/GlassOptics.vue`，浏览器挂载后才生成贴图。Chromium 系浏览器启用 SVG 背景折射，其他浏览器使用半透明磨砂样式。
- 颜色、透明度、响应式布局和减少动态效果的适配放在 `glass.css`。首页背景在 `glass/wave.jpg`。更换图片时建议保留左侧留白。站名、简介、研究方向仍由 `site.config.mjs` 设置。
- 保留 `docs/public/glass-notices.txt`，构建会自动将源代码的许可声明复制到发布目录。
