# 目录规范与模板

## 1. 目录结构规范

所有组会汇报文件统一放置在 `reports/` 目录下，按 **年份 / 年-月 / 单次汇报文件夹** 组织：

```text
reports/
└── YYYY/
    └── YYYY-MM/
        └── YYYY-MM-DD-汇报人-汇报主题/
            ├── meta.json          # （可选）标签、摘要、英文标题、外部链接
            ├── notes.md           # （可选）文字汇报或会议总结
            ├── slides.pdf         # （可选）PDF 幻灯片
            ├── progress.pptx      # （可选）PPTX（CI 自动转 PDF 预览）
            ├── report.docx        # （可选）DOCX（CI 自动转 PDF 预览）
            └── demo.html          # （可选）交互式 HTML 报告（沙箱预览）
```

> **提示**：内容模块完全不限——你可以只传一份 `slides.pptx`，也可以同时传多种格式，网站会自动为所有文件生成切换标签与下载按钮。

## 2. `meta.json` 可选字段说明

| 字段 | 必填 | 说明 |
| :--- | :---: | :--- |
| `title` | 否 | 中文标题（缺省时自动从文件夹名读取） |
| `title_en` | 否 | 英文标题（缺省时回退显示 `title`） |
| `speaker` | 否 | 汇报人姓名（缺省时自动从文件夹名读取） |
| `speakerId` | 否 | 对应 `data/members.json` 中的 `id` |
| `date` | 否 | 汇报日期，格式 `YYYY-MM-DD` |
| `tags` | 否 | 标签字符串数组，如 `["文献精读", "实验进展"]` |
| `summary` | 否 | 中文简短摘要 |
| `summary_en` | 否 | 英文简短摘要 |
| `links` | 否 | 外部链接数组：`[{ "label": "代码", "url": "https://..." }]` |

## 3. 空白模板下载

<script setup>
import { withBase } from 'vitepress'
</script>

- <a :href="withBase('/templates/meta.json')" download="meta.json">下载 meta.json 模板</a>
- <a :href="withBase('/templates/notes.md')" download="notes.md">下载 notes.md 模板</a>

## 4. 自动校验规则

PR 创建后，GitHub Actions 会自动检查：

1. 路径是否符合 `reports/YYYY/YYYY-MM/YYYY-MM-DD-汇报人-主题/`；
2. 是否误提交 `~$*.pptx`、`~$*.docx`、`.DS_Store` 等临时文件；
3. 单文件是否超过 **25 MB**（提醒）或 **50 MB**（拦截）；
4. 文件扩展名是否在 `site.config.mjs` 允许列表内；
5. 若存在 `meta.json`，其 JSON 语法与字段格式是否正确。
