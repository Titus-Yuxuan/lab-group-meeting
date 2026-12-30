import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import siteConfig from '../site.config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPORTS_DIR = path.join(ROOT, 'reports');
const PREVIEWS_DIR = path.join(ROOT, 'docs', 'public', '_previews');

function findLibreOffice() {
  const candidates = [
    siteConfig.officePreview?.libreOfficeCmd,
    'soffice',
    'libreoffice',
    '/Applications/LibreOffice.app/Contents/MacOS/soffice',
  ].filter(Boolean);

  for (const cmd of candidates) {
    try {
      execFileSync(cmd, ['--version'], { stdio: 'ignore' });
      return cmd;
    } catch {
      // try next candidate
    }
  }
  return null;
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name.startsWith('~$')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function sha256Short(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex').slice(0, 16);
}

function main() {
  fs.mkdirSync(PREVIEWS_DIR, { recursive: true });

  if (!siteConfig.officePreview?.enabled) {
    console.log('[convert-office] Office preview conversion disabled in site.config.mjs.');
    return;
  }

  const sourceExts = new Set(
    (siteConfig.officePreview.sourceExtensions || ['.pptx', '.ppt', '.docx', '.doc']).map((e) =>
      e.toLowerCase(),
    ),
  );

  const files = walkFiles(REPORTS_DIR).filter((f) =>
    sourceExts.has(path.extname(f).toLowerCase()),
  );

  if (files.length === 0) {
    console.log('[convert-office] No Office files found in reports/.');
    return;
  }

  const pending = [];
  let cachedCount = 0;

  for (const file of files) {
    const hash = sha256Short(file);
    const outPath = path.join(PREVIEWS_DIR, `${hash}.pdf`);
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 0) {
      cachedCount++;
    } else {
      pending.push({ file, hash, outPath });
    }
  }

  if (process.argv.includes('--check')) {
    console.log(
      `[convert-office] check: pending=${pending.length}, cached=${cachedCount}`,
    );
    if (process.env.GITHUB_OUTPUT) {
      fs.appendFileSync(
        process.env.GITHUB_OUTPUT,
        `needs_convert=${pending.length > 0 ? 'true' : 'false'}\n`,
      );
    }
    return;
  }

  if (pending.length === 0) {
    console.log(`[convert-office] All ${cachedCount} Office preview PDF(s) already cached.`);
    return;
  }

  const soffice = findLibreOffice();
  if (!soffice) {
    console.warn(
      `[convert-office] Warning: LibreOffice not found. Skipped ${pending.length} Office file(s) locally (cached: ${cachedCount}).`,
    );
    console.warn(
      '[convert-office] On GitHub Actions, LibreOffice + CJK fonts are installed automatically for PDF preview generation.',
    );
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-office-pdf-'));
  let converted = 0;
  let failed = 0;

  try {
    for (const item of pending) {
      const rel = path.relative(ROOT, item.file);
      const jobDir = path.join(tmpDir, item.hash);
      fs.mkdirSync(jobDir, { recursive: true });
      try {
        console.log(`[convert-office] Converting ${rel} -> ${item.hash}.pdf`);
        execFileSync(
          soffice,
          ['--headless', '--convert-to', 'pdf', '--outdir', jobDir, item.file],
          { stdio: 'pipe', timeout: 120000 },
        );
        const generated = fs
          .readdirSync(jobDir)
          .find((name) => name.toLowerCase().endsWith('.pdf'));
        if (!generated) {
          throw new Error('LibreOffice produced no PDF output');
        }
        fs.copyFileSync(path.join(jobDir, generated), item.outPath);
        converted++;
      } catch (err) {
        failed++;
        console.warn(`[convert-office] Failed to convert ${rel}: ${err.message}`);
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(
    `[convert-office] Done. Converted: ${converted}, Cached: ${cachedCount}, Failed: ${failed}.`,
  );
}

main();
