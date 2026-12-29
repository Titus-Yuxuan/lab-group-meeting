# 基线实验复现与误差分析（示例摘要）

本目录同时演示了 **PPTX**、**DOCX** 和 **Markdown** 混合提交的效果：

- `progress.pptx`：演示在 GitHub Actions 中通过 LibreOffice 自动转换为 PDF 预览，并保留原 PPTX 下载。
- `report.docx`：演示 Word 文档自动转换预览与原文件下载。
- **本地开发提示**：如果本地电脑未安装 LibreOffice，预览区会友好提示并保留原文件下载按钮；推送到 GitHub 后 CI 会自动完成转换与缓存。

## 阶段指标速览

| 模型 | 准确率 (%) | 延迟 (ms) | 备注 |
| :--- | ---: | ---: | :--- |
| Baseline A | 78.4 | 42 | 默认超参 |
| Baseline B | 81.9 | 58 | 增加数据增强 |
| Baseline C | 83.2 | 61 | 加入温度校准 |
