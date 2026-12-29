import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const genFile = path.resolve(__dirname, '../../.vitepress/.generated/members.json');

export default {
  paths() {
    if (!fs.existsSync(genFile)) return [];
    const members = JSON.parse(fs.readFileSync(genFile, 'utf-8'));
    return members.map((member: any) => ({
      params: {
        id: member.id,
        member,
      },
    }));
  },
};
