import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import MarkdownIt from 'markdown-it';
import { fileURLToPath } from 'node:url';
import siteConfig from '../site.config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPORTS_DIR = path.join(ROOT, 'reports');
const DATA_DIR = path.join(ROOT, 'data');
const PREVIEWS_DIR = path.join(ROOT, 'docs', 'public', '_previews');
const GEN_DIR = path.join(ROOT, '.generated');

const OFFICE_EXTS = new Set(['.pptx', '.ppt', '.docx', '.doc']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif']);
const HTML_EXTS = new Set(['.html', '.htm']);

function normalizeBase(base) {
  let b = base || '/';
  if (!b.startsWith('/')) b = '/' + b;
  if (!b.endsWith('/')) b = b + '/';
  return b;
}

function sha256Short(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex').slice(0, 16);
}

function slugForRelPath(date, relPath) {
  const h = crypto.createHash('sha1').update(relPath.replaceAll('\\', '/')).digest('hex').slice(0, 8);
  return `${date || 'report'}-${h}`;
}

function encodeRelPath(relPath) {
  return relPath
    .split(/[/\\]/)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (err) {
    console.warn(`[build-index] Failed to parse ${path.relative(ROOT, filePath)}: ${err.message}`);
    return fallback;
  }
}

function parseFolderName(folderName, fallbackYearMonth) {
  // Matches: YYYY-MM-DD-speaker-title  or  YYYY-MM-DD_speaker_title
  const match = folderName.match(/^(\d{4}-\d{2}-\d{2})[-_\s]+([^-_\s]+)(?:[-_\s]+(.+))?$/);
  if (match) {
    return {
      date: match[1],
      speaker: match[2],
      title: (match[3] || match[2]).replace(/[-_]+/g, ' ').trim(),
    };
  }
  const dateOnly = folderName.match(/^(\d{4}-\d{2}-\d{2})[-_\s]*(.*)$/);
  if (dateOnly) {
    return {
      date: dateOnly[1],
      speaker: 'Unknown',
      title: (dateOnly[2] || folderName).trim(),
    };
  }
  return {
    date: fallbackYearMonth ? `${fallbackYearMonth}-01` : '1970-01-01',
    speaker: 'Unknown',
    title: folderName,
  };
}

function findReportDirs() {
  const dirs = [];
  if (!fs.existsSync(REPORTS_DIR)) return dirs;

  const yearEntries = fs.readdirSync(REPORTS_DIR, { withFileTypes: true });
  for (const y of yearEntries) {
    if (!y.isDirectory() || y.name.startsWith('.')) continue;
    const yearDir = path.join(REPORTS_DIR, y.name);
    if (!/^\d{4}$/.test(y.name)) continue;

    for (const ym of fs.readdirSync(yearDir, { withFileTypes: true })) {
      if (!ym.isDirectory() || ym.name.startsWith('.')) continue;
      const ymDir = path.join(yearDir, ym.name);
      if (!/^\d{4}-\d{2}$/.test(ym.name)) continue;

      for (const item of fs.readdirSync(ymDir, { withFileTypes: true })) {
        if (!item.isDirectory() || item.name.startsWith('.')) continue;
        dirs.push({
          year: y.name,
          yearMonth: ym.name,
          folderName: item.name,
          absDir: path.join(ymDir, item.name),
          relDir: path.relative(ROOT, path.join(ymDir, item.name)).replaceAll('\\', '/'),
        });
      }
    }
  }
  return dirs;
}

function walkReportFiles(dir, baseDir = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name.startsWith('~$')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkReportFiles(full, baseDir, out);
    } else if (entry.isFile()) {
      if (entry.name === 'meta.json') continue;
      out.push({
        absPath: full,
        relPath: path.relative(baseDir, full).replaceAll('\\', '/'),
        name: entry.name,
        ext: path.extname(entry.name).toLowerCase(),
        size: fs.statSync(full).size,
      });
    }
  }
  return out;
}

function createMarkdownRenderer(fileBaseUrl) {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
  });

  const rewriteUrl = (raw) => {
    if (!raw || /^(https?:|mailto:|tel:|#|data:|\/)/.test(raw)) return raw;
    const cleaned = raw.replace(/^\.\//, '');
    return `${fileBaseUrl}/${encodeRelPath(cleaned)}`;
  };

  const defaultImage =
    md.renderer.rules.image ||
    ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const srcIdx = tokens[idx].attrIndex('src');
    if (srcIdx >= 0) {
      tokens[idx].attrs[srcIdx][1] = rewriteUrl(tokens[idx].attrs[srcIdx][1]);
    }
    return defaultImage(tokens, idx, options, env, self);
  };

  const defaultLink =
    md.renderer.rules.link_open ||
    ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const hrefIdx = tokens[idx].attrIndex('href');
    if (hrefIdx >= 0) {
      const raw = tokens[idx].attrs[hrefIdx][1];
      const rewritten = rewriteUrl(raw);
      tokens[idx].attrs[hrefIdx][1] = rewritten;
      if (/^https?:/.test(rewritten)) {
        tokens[idx].attrSet('target', '_blank');
        tokens[idx].attrSet('rel', 'noopener noreferrer');
      }
    }
    return defaultLink(tokens, idx, options, env, self);
  };

  return md;
}

function previewRank(kind) {
  const order = {
    pdf: 1,
    'office-pdf': 2,
    markdown: 3,
    html: 4,
    image: 5,
    'office-pending': 6,
    other: 7,
  };
  return order[kind] ?? 99;
}

function normalizeMemberLookup(members) {
  const byId = new Map();
  const byName = new Map();
  for (const m of members) {
    byId.set(m.id.toLowerCase(), m);
    if (m.name) byName.set(m.name.toLowerCase(), m);
    if (m.name_en) {
      byName.set(m.name_en.toLowerCase(), m);
      byName.set(m.name_en.replace(/\s+/g, '').toLowerCase(), m);
    }
  }
  return { byId, byName };
}

function loadRawMembers() {
  const membersDir = path.join(DATA_DIR, 'members');
  const roleRank = { PI: 1, Postdoc: 2, PhD: 3, Master: 4, Undergrad: 5, Member: 6, Alumni: 7 };
  if (fs.existsSync(membersDir)) {
    const entries = fs
      .readdirSync(membersDir, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith('.json'))
      .map((d) => {
        const fallbackId = path.basename(d.name, '.json');
        const m = readJsonSafe(path.join(membersDir, d.name), null);
        if (!m || typeof m !== 'object' || Array.isArray(m) || !m.name) return null;
        return {
          id: String(m.id || fallbackId).trim(),
          name: String(m.name).trim(),
          name_en: String(m.name_en || m.name).trim(),
          role: String(m.role || 'Master').trim(),
          role_zh: String(m.role_zh || m.role || '成员').trim(),
          role_en: String(m.role_en || m.role || 'Member').trim(),
          status: String(m.status || (m.role === 'Alumni' ? 'alumni' : 'active')).trim(),
          year: String(m.year || '').trim(),
          focus: Array.isArray(m.focus) ? m.focus : [],
          focus_en: Array.isArray(m.focus_en) ? m.focus_en : Array.isArray(m.focus) ? m.focus : [],
          email: String(m.email || '').trim(),
          homepage: String(m.homepage || '').trim(),
          github: String(m.github || '').trim(),
          bio: String(m.bio || '').trim(),
          bio_en: String(m.bio_en || m.bio || '').trim(),
        };
      })
      .filter(Boolean);

    entries.sort((a, b) => {
      const sa = a.status === 'alumni' ? 1 : 0;
      const sb = b.status === 'alumni' ? 1 : 0;
      if (sa !== sb) return sa - sb;
      const ra = roleRank[a.role] ?? 6;
      const rb = roleRank[b.role] ?? 6;
      if (ra !== rb) return ra - rb;
      if (a.year && b.year && a.year !== b.year) return a.year.localeCompare(b.year);
      return a.name.localeCompare(b.name, 'zh');
    });
    return entries;
  }
  return readJsonSafe(path.join(DATA_DIR, 'members.json'), []);
}

function main() {
  fs.mkdirSync(GEN_DIR, { recursive: true });
  const base = normalizeBase(siteConfig.base);

  const rawMembers = loadRawMembers();
  const lookup = normalizeMemberLookup(rawMembers);
  const reportDirs = findReportDirs();

  const reports = [];
  const memberReportMap = new Map();

  for (const dir of reportDirs) {
    const meta = readJsonSafe(path.join(dir.absDir, 'meta.json'), {});
    const parsed = parseFolderName(dir.folderName, dir.yearMonth);

    const date = meta.date || parsed.date;
    const year = date.slice(0, 4) || dir.year;
    const yearMonth = date.slice(0, 7) || dir.yearMonth;
    const slug = slugForRelPath(date, dir.relDir);

    const rawSpeaker = meta.speaker || parsed.speaker;
    const matchedMember =
      (meta.speakerId && lookup.byId.get(String(meta.speakerId).toLowerCase())) ||
      lookup.byName.get(String(rawSpeaker).toLowerCase()) ||
      lookup.byName.get(String(rawSpeaker).replace(/\s+/g, '').toLowerCase()) ||
      null;

    const speakerId = matchedMember
      ? matchedMember.id
      : meta.speakerId ||
        String(rawSpeaker)
          .toLowerCase()
          .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
          .replace(/^-|-$/g, '') ||
        'unknown';

    const speaker = matchedMember ? matchedMember.name : rawSpeaker;
    const speaker_en = matchedMember ? matchedMember.name_en || matchedMember.name : rawSpeaker;

    const fileBaseRelative = `_files/${slug}`;
    const fileBaseWithSite = `${base}${fileBaseRelative}`;
    const mdRenderer = createMarkdownRenderer(fileBaseWithSite);

    const rawFiles = walkReportFiles(dir.absDir);
    const files = rawFiles
      .map((f) => {
        const downloadUrl = `${fileBaseRelative}/${encodeRelPath(f.relPath)}`;
        let previewKind = 'other';
        let previewUrl = null;
        let htmlContent = null;
        let officeHash = null;

        if (f.ext === '.pdf') {
          previewKind = 'pdf';
          previewUrl = downloadUrl;
        } else if (OFFICE_EXTS.has(f.ext)) {
          officeHash = sha256Short(f.absPath);
          const previewFile = path.join(PREVIEWS_DIR, `${officeHash}.pdf`);
          if (fs.existsSync(previewFile) && fs.statSync(previewFile).size > 0) {
            previewKind = 'office-pdf';
            previewUrl = `_previews/${officeHash}.pdf`;
          } else {
            previewKind = 'office-pending';
          }
        } else if (f.ext === '.md') {
          previewKind = 'markdown';
          const text = fs.readFileSync(f.absPath, 'utf-8');
          htmlContent = mdRenderer
            .render(text)
            .replace(
              /<li>\[([ xX])\]\s+/g,
              (_, mark) =>
                `<li class="lab-task-item"><input type="checkbox" disabled${mark.toLowerCase() === 'x' ? ' checked' : ''} /> `,
            );
        } else if (HTML_EXTS.has(f.ext)) {
          previewKind = 'html';
          previewUrl = downloadUrl;
        } else if (IMAGE_EXTS.has(f.ext)) {
          previewKind = 'image';
          previewUrl = downloadUrl;
        }

        return {
          name: f.name,
          relPath: f.relPath,
          ext: f.ext.replace(/^\./, '') || 'file',
          size: f.size,
          sizeText: formatBytes(f.size),
          downloadUrl,
          previewKind,
          previewUrl,
          officeHash,
          htmlContent,
        };
      })
      .sort((a, b) => previewRank(a.previewKind) - previewRank(b.previewKind) || a.name.localeCompare(b.name));

    const formats = [...new Set(files.map((f) => f.ext.toUpperCase()))];
    const tags = Array.isArray(meta.tags) ? meta.tags.map(String) : [];

    const report = {
      slug,
      folderName: dir.folderName,
      relDir: dir.relDir,
      date,
      year,
      yearMonth,
      title: meta.title || parsed.title,
      title_en: meta.title_en || meta.title || parsed.title,
      speaker,
      speaker_en,
      speakerId,
      speakerRegistered: Boolean(matchedMember),
      tags,
      summary: meta.summary || '',
      summary_en: meta.summary_en || meta.summary || '',
      links: Array.isArray(meta.links) ? meta.links : [],
      fileCount: files.length,
      formats,
      files,
    };

    reports.push(report);

    if (!memberReportMap.has(speakerId)) {
      memberReportMap.set(speakerId, {
        id: speakerId,
        name: speaker,
        name_en: speaker_en,
        registered: Boolean(matchedMember),
        reports: [],
      });
    }
    memberReportMap.get(speakerId).reports.push({
      slug: report.slug,
      date: report.date,
      title: report.title,
      title_en: report.title_en,
      tags: report.tags,
      formats: report.formats,
    });
  }

  // Sort newest first
  reports.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

  // Enrich members list (keep registered order, append unregistered speakers who submitted reports)
  const members = rawMembers.map((m) => {
    const entry = memberReportMap.get(m.id);
    const list = entry ? entry.reports.sort((a, b) => b.date.localeCompare(a.date)) : [];
    return {
      ...m,
      registered: true,
      reportCount: list.length,
      latestDate: list[0]?.date || null,
      reports: list,
    };
  });

  for (const [id, entry] of memberReportMap.entries()) {
    if (!entry.registered) {
      const list = entry.reports.sort((a, b) => b.date.localeCompare(a.date));
      members.push({
        id,
        name: entry.name,
        name_en: entry.name_en,
        role: 'Member',
        role_zh: '成员（未登记）',
        role_en: 'Member',
        status: 'active',
        year: '',
        focus: [],
        focus_en: [],
        email: '',
        homepage: '',
        github: '',
        bio: '',
        bio_en: '',
        registered: false,
        reportCount: list.length,
        latestDate: list[0]?.date || null,
        reports: list,
      });
    }
  }

  // Facets for filter bar
  const years = [...new Set(reports.map((r) => r.year))].sort((a, b) => b.localeCompare(a));
  const yearMonths = [...new Set(reports.map((r) => r.yearMonth))].sort((a, b) => b.localeCompare(a));
  const tags = [...new Set(reports.flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b, 'zh'));
  const formats = [...new Set(reports.flatMap((r) => r.formats))].sort();
  const speakers = [...new Map(reports.map((r) => [r.speakerId, { id: r.speakerId, name: r.speaker, name_en: r.speaker_en }])).values()];

  const facets = { years, yearMonths, tags, formats, speakers };

  // Strip bulky htmlContent for the listing index so Explorer loads instantaneously
  const reportsList = reports.map((r) => ({
    ...r,
    files: r.files.map(({ htmlContent, ...rest }) => rest),
  }));

  fs.writeFileSync(path.join(GEN_DIR, 'reports.json'), JSON.stringify(reports, null, 2));
  fs.writeFileSync(path.join(GEN_DIR, 'reports-list.json'), JSON.stringify(reportsList, null, 2));
  fs.writeFileSync(path.join(GEN_DIR, 'members.json'), JSON.stringify(members, null, 2));
  fs.writeFileSync(path.join(GEN_DIR, 'facets.json'), JSON.stringify(facets, null, 2));
  fs.writeFileSync(
    path.join(GEN_DIR, 'build-meta.json'),
    JSON.stringify(
      {
        builtAt: new Date().toISOString(),
        reportCount: reports.length,
        memberCount: members.length,
        privateMode: Boolean(siteConfig.privateMode),
      },
      null,
      2,
    ),
  );

  console.log(
    `[build-index] Indexed ${reports.length} report(s), ${members.length} member(s), ${facets.tags.length} tag(s).`,
  );

  if (siteConfig.privateMode) {
    console.log(
      '[build-index] NOTE: privateMode=true is active (noindex enabled, external repo links hidden).',
    );
    console.log(
      '[build-index] Reminder: GitHub Free does not support Pages on Private repos. Deploy dist/ via GitHub Pro/Team Pages, Cloudflare Access, or your lab server.',
    );
  }
}

main();
