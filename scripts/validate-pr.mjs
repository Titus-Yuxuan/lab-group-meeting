import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import siteConfig from '../site.config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const checkAll = args.includes('--all');
const reportArgIdx = args.indexOf('--report');
const reportOutputPath = reportArgIdx >= 0 ? args[reportArgIdx + 1] : null;

const WARN_BYTES = (siteConfig.limits?.warnMB ?? 25) * 1024 * 1024;
const MAX_BYTES = (siteConfig.limits?.maxFileMB ?? 50) * 1024 * 1024;
const ALLOWED_EXTS = new Set((siteConfig.allowedExtensions || []).map((e) => e.toLowerCase()));

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(path.relative(ROOT, full).replaceAll('\\', '/'));
    }
  }
  return out;
}

function getChangedFiles() {
  if (checkAll) {
    return [
      ...walkFiles(path.join(ROOT, 'reports')),
      ...walkFiles(path.join(ROOT, 'data')),
    ];
  }

  const baseRef = process.env.GITHUB_BASE_REF;
  const diffTargets = [];
  if (baseRef) diffTargets.push([`origin/${baseRef}...HEAD`]);
  diffTargets.push(['origin/main...HEAD'], ['HEAD~1..HEAD']);

  for (const target of diffTargets) {
    try {
      const out = execFileSync(
        'git',
        ['-c', 'core.quotepath=false', 'diff', '-z', '--name-only', '--diff-filter=ACMR', ...target],
        { cwd: ROOT, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] },
      );
      return out
        .split('\0')
        .map((s) => s.trim())
        .filter(Boolean);
    } catch {
      // try next diff range
    }
  }

  // Fallback when no git history available
  return [
    ...walkFiles(path.join(ROOT, 'reports')),
    ...walkFiles(path.join(ROOT, 'data')),
  ];
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isJunkFile(filePath) {
  const base = path.basename(filePath);
  return (
    base === '.DS_Store' ||
    base === 'Thumbs.db' ||
    base.startsWith('~$') ||
    base.endsWith('.swp')
  );
}

function validate() {
  const files = getChangedFiles();
  const errors = [];
  const warnings = [];
  const checkedReports = [];

  for (const rel of files) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;

    if (isJunkFile(rel)) {
      errors.push(`检测到临时/系统垃圾文件：\`${rel}\`，请删除后再提交。`);
      continue;
    }

    if (rel.startsWith('data/') && rel.endsWith('.json')) {
      try {
        const parsed = JSON.parse(fs.readFileSync(abs, 'utf-8'));
        if (rel.startsWith('data/members/')) {
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            errors.push(`成员文件必须是 JSON 对象：\`${rel}\``);
          } else {
            if (!parsed.id || !parsed.name || !parsed.role) {
              errors.push(`成员文件缺少必填字段（id / name / role）：\`${rel}\``);
            }
            if (parsed.focus !== undefined && !Array.isArray(parsed.focus)) {
              errors.push(`成员文件中的 \`focus\` 必须是字符串数组：\`${rel}\``);
            }
          }
        }
      } catch (err) {
        errors.push(`数据文件 JSON 格式错误：\`${rel}\` — ${err.message}`);
      }
      continue;
    }

    if (!rel.startsWith('reports/')) continue;

    checkedReports.push(rel);
    const parts = rel.split('/');
    // Expect: reports/YYYY/YYYY-MM/YYYY-MM-DD-speaker-title/...
    if (parts.length < 5) {
      errors.push(
        `路径层级不规范：\`${rel}\`。请放在 \`reports/YYYY/YYYY-MM/YYYY-MM-DD-汇报人-主题/\` 目录下。`,
      );
      continue;
    }

    const [, year, yearMonth, folder] = parts;
    if (!/^\d{4}$/.test(year)) {
      errors.push(`年份目录不规范：\`${rel}\`（应为 4 位数字，如 \`2026\`）。`);
    }
    if (!/^\d{4}-\d{2}$/.test(yearMonth) || !yearMonth.startsWith(year)) {
      errors.push(`月份目录不规范：\`${rel}\`（应为 \`YYYY-MM\`，如 \`2026-12\`）。`);
    }
    if (!/^\d{4}-\d{2}-\d{2}[-_\s]+[^-_\s]+/.test(folder)) {
      warnings.push(
        `汇报文件夹名建议遵循 \`YYYY-MM-DD-汇报人-主题\` 格式：\`${folder}\`（仍可构建，但自动解析信息可能不完整）。`,
      );
    }

    const size = fs.statSync(abs).size;
    if (size > MAX_BYTES) {
      errors.push(
        `文件过大（${formatMB(size)} > 上限 ${siteConfig.limits.maxFileMB} MB）：\`${rel}\`。请压缩或改用外部链接/网盘。`,
      );
    } else if (size > WARN_BYTES) {
      warnings.push(
        `文件体积偏大（${formatMB(size)}，超过提醒值 ${siteConfig.limits.warnMB} MB）：\`${rel}\`，建议适当压缩图片/视频。`,
      );
    }

    const base = path.basename(rel);
    if (base === 'meta.json') {
      try {
        const meta = JSON.parse(fs.readFileSync(abs, 'utf-8'));
        if (meta.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(meta.date))) {
          errors.push(`\`${rel}\` 中的 \`date\` 格式应为 \`YYYY-MM-DD\`。`);
        }
        if (meta.tags !== undefined && (!Array.isArray(meta.tags) || meta.tags.some((t) => typeof t !== 'string'))) {
          errors.push(`\`${rel}\` 中的 \`tags\` 必须是字符串数组，例如 \`["文献精读", "进展"]\`。`);
        }
        if (meta.links !== undefined && !Array.isArray(meta.links)) {
          errors.push(`\`${rel}\` 中的 \`links\` 必须是对象数组。`);
        }
      } catch (err) {
        errors.push(`\`${rel}\` JSON 解析失败：${err.message}`);
      }
      continue;
    }

    const ext = path.extname(rel).toLowerCase();
    if (ALLOWED_EXTS.size > 0 && !ALLOWED_EXTS.has(ext)) {
      errors.push(
        `不支持的文件格式 \`${ext || '(无扩展名)'}\`：\`${rel}\`。如需放开请在 \`site.config.mjs\` 的 \`allowedExtensions\` 中添加。`,
      );
    }
  }

  const lines = [];
  lines.push('### 组会汇报提交自动校验报告');
  lines.push('');
  lines.push(`- 扫描变更文件数：${files.length}（其中 \`reports/\` 文件：${checkedReports.length}）`);
  lines.push(`- 体积阈值：提醒 ${siteConfig.limits.warnMB} MB / 拦截 ${siteConfig.limits.maxFileMB} MB`);
  lines.push('');

  if (errors.length === 0 && warnings.length === 0) {
    lines.push('✅ **全部检查通过！** 管理员合并 PR 后将自动转换 Office 预览并部署到主页。');
  } else {
    if (errors.length > 0) {
      lines.push(`#### ❌ 需要修复（${errors.length} 项）`);
      for (const e of errors) lines.push(`- ${e}`);
      lines.push('');
    }
    if (warnings.length > 0) {
      lines.push(`#### ⚠️ 提醒建议（${warnings.length} 项）`);
      for (const w of warnings) lines.push(`- ${w}`);
      lines.push('');
    }
    if (errors.length === 0) {
      lines.push('✅ 未发现阻断性错误，可正常合并。');
    }
  }

  const markdown = lines.join('\n') + '\n';
  console.log(markdown);

  if (reportOutputPath) {
    fs.mkdirSync(path.dirname(path.resolve(reportOutputPath)), { recursive: true });
    fs.writeFileSync(reportOutputPath, markdown, 'utf-8');
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown, 'utf-8');
  }

  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

validate();
