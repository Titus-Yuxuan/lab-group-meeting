import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const genFile = path.resolve(__dirname, '../../.vitepress/.generated/reports.json');

export default {
  paths() {
    if (!fs.existsSync(genFile)) return [];
    const reports = JSON.parse(fs.readFileSync(genFile, 'utf-8'));
    return reports.map((report: any) => ({
      params: {
        slug: report.slug,
        report,
      },
    }));
  },
};
