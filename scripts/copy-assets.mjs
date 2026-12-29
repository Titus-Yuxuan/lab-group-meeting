import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GEN_REPORTS = path.join(ROOT, 'docs', '.vitepress', '.generated', 'reports.json');
const FILES_DIR = path.join(ROOT, 'docs', 'public', '_files');

function main() {
  if (!fs.existsSync(GEN_REPORTS)) {
    throw new Error('Missing generated reports.json. Run scripts/build-index.mjs first.');
  }

  const reports = JSON.parse(fs.readFileSync(GEN_REPORTS, 'utf-8'));

  // Clean _files only; preserve _previews cache!
  fs.rmSync(FILES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FILES_DIR, { recursive: true });

  let copiedCount = 0;

  for (const report of reports) {
    const srcRoot = path.join(ROOT, report.relDir);
    const dstRoot = path.join(FILES_DIR, report.slug);
    for (const file of report.files) {
      const src = path.join(srcRoot, file.relPath);
      const dst = path.join(dstRoot, file.relPath);
      if (!fs.existsSync(src)) continue;
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      copiedCount++;
    }
  }

  console.log(`[copy-assets] Copied ${copiedCount} file(s) to docs/public/_files/.`);
}

main();
