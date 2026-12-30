# 保姆级提交流程

课题组使用 **GitHub Pull Request（PR）** 收集与归档组会汇报材料。无论你是否熟悉 Git，都可以选择适合自己的方式提交：

- **方式一：网页端直接上传（推荐初学者，无需安装任何软件）**
- **方式二：本地 Git 命令行提交（推荐熟悉 Git 的同学）**

---

## 方式一：网页端零门槛提交（5 步完成）

### 第 1 步：打开对应月份的目录

在 GitHub 仓库中依次点开：

```text
reports / 2026 / 2026-12 /
```

> 如果当年或当月目录还不存在，先点击右上角 `Add file → Create new file`，在路径框输入 `2026/2026-12/2026-12-30-你的姓名-汇报主题/notes.md` 即可一次性创建多层目录。

### 第 2 步：创建自己的汇报文件夹

文件夹命名格式：

```text
YYYY-MM-DD-汇报人-汇报主题
```

示例：
- `2026-12-30-张三-多模态检索阶段汇报`
- `2026-12-30-WangWu-Benchmark-Demo`

### 第 3 步：上传文件（格式与内容不限）

进入你的文件夹后点击 `Add file → Upload files`，把本次汇报的文件直接拖进去。支持：

- **文档/幻灯片**：`.pdf`、`.pptx`、`.ppt`、`.docx`、`.doc`
- **笔记/网页**：`.md`、`.html`
- **图片/数据**：`.png`、`.jpg`、`.svg`、`.csv`、`.ipynb`、`.zip` 等

> **可选**：放入一个 `meta.json` 可以补充标签、英文标题和摘要；忘记放也能正常解析上线！

### 第 4 步：创建 Pull Request（PR）

在页面底部的 **Commit changes** 区域：

1. 填写简短提交说明（例如：`新增 2026-12-30 张三汇报`）；
2. **务必选择第二项**：`Create a new branch for this commit and start a pull request`；
3. 点击 `Propose changes` → `Create pull request`。

### 第 5 步：等待自动检查并由管理员合并

- 创建 PR 后约 10–30 秒，机器人会自动检查目录规范、文件体积和 JSON 语法，并在 PR 下方给出**中文检查报告**；
- 显示绿勾后，等待管理员点击 `Merge pull request`；
- 合并后约 1–2 分钟，主页会自动更新，PPTX/DOCX 会自动生成 PDF 站内预览！

---

## 方式二：本地 Git PR 提交

```bash
# 1. 拉取最新主分支并新建工作分支
git checkout main
git pull origin main
git checkout -b report/2026-12-30-zhangsan

# 2. 新建目录并放入你的汇报文件
mkdir -p "reports/2026/2026-12/2026-12-30-张三-多模态检索进展"
cp ~/Downloads/slides.pptx "reports/2026/2026-12/2026-12-30-张三-多模态检索进展/"

# 3. 本地可选自检（无需安装依赖也可直接提 PR）
npm run validate:all

# 4. 提交并推送分支
git add reports/
git commit -m "report: 2026-12-30 张三 多模态检索进展"
git push -u origin report/2026-12-30-zhangsan
```

然后打开 GitHub 仓库页面，点击提示条中的 **Compare & pull request** 创建 PR。

---

## 常见问题

### Q1：PPTX / DOCX 会丢失吗？别人能下载原文件吗？
不会丢失。GitHub Actions 仅在构建站点时用 LibreOffice 生成**临时 PDF 预览副本**（不改动你的原文件），页面同时提供「在线预览」与「下载原文件」。

### Q2：文件太大上传失败或被拦截怎么办？
单文件超过 **25 MB** 会收到黄色提醒，超过 **50 MB** 会被自动拦截（GitHub 硬上限为 100 MB）。建议在 PowerPoint 中执行「压缩图片」（150 ppi），或将大视频上传至网盘并在 `meta.json` / `notes.md` 中放链接。

### Q3：我的姓名还没有出现在「成员」列表怎么办？
没关系，系统会自动识别并生成临时归档页。如需完善个人简介与研究方向，可在 PR 中顺便编辑 `data/members.json`。
