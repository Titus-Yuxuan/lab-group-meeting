/**
 * Cloudflare Worker — 课题组组会汇报安全提交中转
 * -----------------------------------------------------------
 * 组员在前端 /submit 页面上传文件 + 输入课题组口令：
 * 1. 本 Worker 在服务端校验来源 CORS、口令（恒定时间比较）、文件格式与体积；
 * 2. 使用加密存储在 Worker Secret 中的 GITHUB_TOKEN 通过 Git Data API
 *    在目标仓库 reports/YYYY/YYYY-MM/YYYY-MM-DD-姓名-主题/ 下生成单个干净提交；
 * 3. 默认创建 Pull Request 供管理员审核（触发 pr-check.yml 自动校验）；
 *    不向前端泄露 Token 或仓库内部细节。
 */

interface Env {
  GITHUB_TOKEN: string;
  SUBMIT_PASSCODE: string;
  GITHUB_OWNER: string;
  GITHUB_REPO: string;
  GITHUB_BRANCH?: string;
  ALLOWED_ORIGINS?: string;
  AUTO_MERGE?: string;
  MAX_TOTAL_MB?: string;
  MAX_FILE_MB?: string;
}

const ALLOWED_EXTENSIONS = new Set([
  '.md', '.pdf', '.pptx', '.ppt', '.docx', '.doc',
  '.html', '.htm', '.png', '.jpg', '.jpeg', '.webp',
  '.svg', '.gif', '.txt', '.csv', '.json', '.ipynb', '.zip',
]);

function corsHeaders(origin: string | null, env: Env): HeadersInit {
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const match = origin && allowed.includes(origin) ? origin : allowed[0] || '';
  return {
    'Access-Control-Allow-Origin': match,
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(data: unknown, status: number, origin: string | null, env: Env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin, env),
    },
  });
}

async function timingSafeEquals(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

function sanitizeSegment(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\.{2,}/g, '')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}

function sanitizeFilename(raw: string): string {
  const base = raw.split(/[/\\]/).pop() || 'file';
  const cleaned = base
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/^\.+/, '')
    .trim();
  return cleaned || 'attachment';
}

function extOf(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    parts.push(String.fromCharCode.apply(null, Array.from(slice)));
  }
  return btoa(parts.join(''));
}

function randomShortId(): string {
  const arr = new Uint8Array(4);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function ghFetch(
  env: Env,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const url = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}${path}`;
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'lab-report-submit-worker/1.0',
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

async function ghJson<T = any>(env: Env, path: string, init?: RequestInit): Promise<T> {
  const res = await ghFetch(env, path, init);
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`GitHub API ${res.status} on ${path}: ${detail.slice(0, 300)}`);
  }
  return res.json() as Promise<T>;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin, env) });
    }

    if (request.method === 'GET') {
      return jsonResponse({ ok: true, service: 'lab-report-submit-worker' }, 200, origin, env);
    }

    if (request.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, origin, env);
    }

    if (!env.GITHUB_TOKEN || !env.SUBMIT_PASSCODE) {
      return jsonResponse(
        { ok: false, error: '服务端尚未完成 Secret 配置（GITHUB_TOKEN / SUBMIT_PASSCODE）。' },
        500,
        origin,
        env,
      );
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return jsonResponse({ ok: false, error: '无法解析表单数据，请使用 multipart/form-data。' }, 400, origin, env);
    }

    const passcode = String(form.get('passcode') || '').trim();
    if (!passcode || !(await timingSafeEquals(passcode, env.SUBMIT_PASSCODE))) {
      return jsonResponse({ ok: false, error: '提交口令不正确，请向课题组管理员确认。' }, 401, origin, env);
    }

    const date = String(form.get('date') || '').trim();
    const speaker = String(form.get('speaker') || '').trim();
    const title = String(form.get('title') || '').trim();
    const titleEn = String(form.get('title_en') || '').trim();
    const summary = String(form.get('summary') || '').trim();
    const tagsRaw = String(form.get('tags') || '').trim();
    const linksRaw = String(form.get('links') || '').trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return jsonResponse({ ok: false, error: '日期格式应为 YYYY-MM-DD。' }, 400, origin, env);
    }
    if (!speaker || !title) {
      return jsonResponse({ ok: false, error: '汇报人与标题为必填项。' }, 400, origin, env);
    }

    const files = form
      .getAll('files')
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (files.length === 0) {
      return jsonResponse({ ok: false, error: '请至少上传一个汇报文件。' }, 400, origin, env);
    }

    const maxFileBytes = Number(env.MAX_FILE_MB || 25) * 1024 * 1024;
    const maxTotalBytes = Number(env.MAX_TOTAL_MB || 25) * 1024 * 1024;
    let totalBytes = 0;
    const sanitizedFiles: { file: File; name: string }[] = [];
    const usedNames = new Set<string>();

    for (const f of files) {
      const safeName = sanitizeFilename(f.name);
      if (safeName === '.DS_Store' || safeName === 'Thumbs.db' || safeName.startsWith('~$')) {
        return jsonResponse({ ok: false, error: `包含临时/系统文件：${safeName}` }, 400, origin, env);
      }
      if (safeName.toLowerCase() === 'meta.json') {
        continue; // meta.json is generated automatically from the form fields
      }
      const ext = extOf(safeName);
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return jsonResponse({ ok: false, error: `不支持的文件格式：${ext || safeName}` }, 400, origin, env);
      }
      if (f.size > maxFileBytes) {
        return jsonResponse(
          { ok: false, error: `单文件超过 ${env.MAX_FILE_MB || 25} MB 上限：${safeName}` },
          413,
          origin,
          env,
        );
      }
      totalBytes += f.size;
      if (totalBytes > maxTotalBytes) {
        return jsonResponse(
          { ok: false, error: `本次上传总大小超过 ${env.MAX_TOTAL_MB || 25} MB 上限，请压缩或分批提交。` },
          413,
          origin,
          env,
        );
      }

      let uniqueName = safeName;
      let counter = 1;
      while (usedNames.has(uniqueName.toLowerCase())) {
        const dot = safeName.lastIndexOf('.');
        uniqueName =
          dot > 0
            ? `${safeName.slice(0, dot)}-${counter}${safeName.slice(dot)}`
            : `${safeName}-${counter}`;
        counter++;
      }
      usedNames.add(uniqueName.toLowerCase());
      sanitizedFiles.push({ file: f, name: uniqueName });
    }

    if (sanitizedFiles.length === 0) {
      return jsonResponse({ ok: false, error: '没有可提交的有效汇报文件。' }, 400, origin, env);
    }

    const tags = tagsRaw
      ? tagsRaw.split(/[,，、;；]/).map((s) => s.trim()).filter(Boolean).slice(0, 8)
      : [];

    const links = linksRaw
      ? linksRaw
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => /^https?:\/\//i.test(line))
          .slice(0, 6)
          .map((url, idx) => ({ label: `参考链接 ${idx + 1}`, url }))
      : [];

    const year = date.slice(0, 4);
    const yearMonth = date.slice(0, 7);
    const folder = `${date}-${sanitizeSegment(speaker, 'member')}-${sanitizeSegment(title, 'report')}`;
    const baseDir = `reports/${year}/${yearMonth}/${folder}`;
    const baseBranch = env.GITHUB_BRANCH || 'main';
    const submissionId = randomShortId();
    const targetBranch = `report/${date}-${submissionId}`;
    const autoMerge = String(env.AUTO_MERGE || 'false').toLowerCase() === 'true';

    try {
      // 1. Read base branch HEAD commit & tree SHA
      const refData = await ghJson<{ object: { sha: string } }>(
        env,
        `/git/ref/heads/${encodeURIComponent(baseBranch)}`,
      );
      const parentSha = refData.object.sha;
      const parentCommit = await ghJson<{ tree: { sha: string } }>(
        env,
        `/git/commits/${parentSha}`,
      );

      // 2. Upload meta.json blob
      const metaObj = {
        title,
        ...(titleEn ? { title_en: titleEn } : {}),
        speaker,
        date,
        tags,
        summary,
        links,
      };
      const metaBlob = await ghJson<{ sha: string }>(env, '/git/blobs', {
        method: 'POST',
        body: JSON.stringify({
          content: JSON.stringify(metaObj, null, 2) + '\n',
          encoding: 'utf-8',
        }),
      });

      const treeEntries: { path: string; mode: string; type: string; sha: string }[] = [
        { path: `${baseDir}/meta.json`, mode: '100644', type: 'blob', sha: metaBlob.sha },
      ];

      // 3. Upload each attached file sequentially as a base64 Git blob
      for (const item of sanitizedFiles) {
        const buf = new Uint8Array(await item.file.arrayBuffer());
        const b64 = bytesToBase64(buf);
        const blob = await ghJson<{ sha: string }>(env, '/git/blobs', {
          method: 'POST',
          body: JSON.stringify({ content: b64, encoding: 'base64' }),
        });
        treeEntries.push({
          path: `${baseDir}/${item.name}`,
          mode: '100644',
          type: 'blob',
          sha: blob.sha,
        });
      }

      // 4. Create new tree & single clean commit
      const newTree = await ghJson<{ sha: string }>(env, '/git/trees', {
        method: 'POST',
        body: JSON.stringify({
          base_tree: parentCommit.tree.sha,
          tree: treeEntries,
        }),
      });

      const newCommit = await ghJson<{ sha: string }>(env, '/git/commits', {
        method: 'POST',
        body: JSON.stringify({
          message: `report: ${date} ${speaker} ${title}`,
          tree: newTree.sha,
          parents: [parentSha],
        }),
      });

      if (autoMerge) {
        await ghJson(env, `/git/refs/heads/${encodeURIComponent(baseBranch)}`, {
          method: 'PATCH',
          body: JSON.stringify({ sha: newCommit.sha }),
        });
        return jsonResponse(
          {
            ok: true,
            mode: 'direct',
            submissionId,
            folder,
            fileCount: sanitizedFiles.length,
            message: '提交成功！已直接归档并触发自动构建，约 1–2 分钟后即可在「汇报归档」中查看。',
          },
          200,
          origin,
          env,
        );
      }

      // 5. Create branch and open Pull Request for admin review
      await ghJson(env, '/git/refs', {
        method: 'POST',
        body: JSON.stringify({
          ref: `refs/heads/${targetBranch}`,
          sha: newCommit.sha,
        }),
      });

      const pr = await ghJson<{ number: number }>(env, '/pulls', {
        method: 'POST',
        body: JSON.stringify({
          title: `组会汇报：${date} ${speaker} - ${title}`,
          head: targetBranch,
          base: baseBranch,
          body: [
            '本 PR 由课题组网页端 `/submit` 安全中转自动创建。',
            '',
            `- **日期**：${date}`,
            `- **汇报人**：${speaker}`,
            `- **主题**：${title}`,
            `- **标签**：${tags.length ? tags.join('、') : '（未填写）'}`,
            `- **附件数**：${sanitizedFiles.length}`,
            summary ? `- **摘要**：${summary}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        }),
      });

      return jsonResponse(
        {
          ok: true,
          mode: 'pr',
          prNumber: pr.number,
          submissionId,
          folder,
          fileCount: sanitizedFiles.length,
          message: `提交成功！编号 #${pr.number}，等待管理员审核合并后约 1–2 分钟自动上线主页。`,
        },
        200,
        origin,
        env,
      );
    } catch (err: any) {
      return jsonResponse(
        {
          ok: false,
          error: '服务器提交失败，请稍后重试或联系管理员。',
          detail: err?.message ? String(err.message).slice(0, 200) : undefined,
        },
        502,
        origin,
        env,
      );
    }
  },
};
