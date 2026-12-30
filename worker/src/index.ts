/**
 * Cloudflare Worker — 课题组组会平台后端（认证 + 审核 + 安全提交中转）
 * -----------------------------------------------------------------
 * 1. 认证与成员数据库（Cloudflare D1 `lab-auth-db`）：
 *    - 注册申请：绑定 姓名 + 学号（UNIQUE）+ 邮箱（UNIQUE）+ 密码（PBKDF2-SHA256 哈希）
 *    - 查重：学号已登记返回「该学号已注册」，邮箱已登记返回「该邮箱已注册」
 *    - 审核：管理员通过后账号状态置为 approved，并自动生成 data/members/<id>.json PR
 *    - 登录：approved 成员邮箱+密码登录，签发 30 天 Bearer Session；更改邮箱仅限管理员
 * 2. 汇报上传（POST /）：
 *    - 已登录 approved 成员携带 Authorization: Bearer <token> 免口令直接上传
 *    - （保留 SUBMIT_PASSCODE 作为旧版/脚本兼容入口；未认证游客直接 401 拦截）
 * 3. 管理员接口（/admin/*）：
 *    - 使用 X-Admin-Passcode（匹配 ADMIN_PASSCODE 或 SUBMIT_PASSCODE）或 is_admin=1 会话鉴权
 */

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface Env {
  DB: D1Database;
  GITHUB_TOKEN: string;
  SUBMIT_PASSCODE: string;
  ADMIN_PASSCODE?: string;
  GITHUB_OWNER: string;
  GITHUB_REPO: string;
  GITHUB_BRANCH?: string;
  ALLOWED_ORIGINS?: string;
  AUTO_MERGE?: string;
  MAX_TOTAL_MB?: string;
  MAX_FILE_MB?: string;
}

interface UserRow {
  id: string;
  student_id: string;
  email: string;
  name: string;
  name_en: string;
  role: string;
  is_admin: number;
  is_lab_member: number;
  year: string;
  focus: string;
  homepage: string;
  bio: string;
  password_hash: string;
  status: 'pending' | 'approved' | 'rejected' | 'disabled';
  member_id: string;
  created_at: string;
  reviewed_at: string;
  review_note: string;
}

const ALLOWED_EXTENSIONS = new Set([
  '.md', '.pdf', '.pptx', '.ppt', '.docx', '.doc',
  '.html', '.htm', '.png', '.jpg', '.jpeg', '.webp',
  '.svg', '.gif', '.txt', '.csv', '.json', '.ipynb', '.zip',
]);

const ROLE_META: Record<string, { role_zh: string; role_en: string; status: 'active' | 'alumni' }> = {
  PI: { role_zh: '教授 / 课题组负责人', role_en: 'Professor / Principal Investigator', status: 'active' },
  Postdoc: { role_zh: '博士后', role_en: 'Postdoctoral Fellow', status: 'active' },
  PhD: { role_zh: '博士研究生', role_en: 'Ph.D. Student', status: 'active' },
  Master: { role_zh: '硕士研究生', role_en: 'M.S. Student', status: 'active' },
  Undergrad: { role_zh: '本科生', role_en: 'Undergraduate Student', status: 'active' },
  Alumni: { role_zh: '校友 / 已毕业成员', role_en: 'Alumni', status: 'alumni' },
};

const SESSION_DAYS = 30;
const PBKDF2_ITERS = 100000;

function corsHeaders(origin: string | null, env: Env): HeadersInit {
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const match = origin && allowed.includes(origin) ? origin : allowed[0] || '';
  return {
    'Access-Control-Allow-Origin': match,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Passcode',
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

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return toHex(new Uint8Array(digest));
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

async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERS },
    key,
    256,
  );
  return `pbkdf2$${toHex(salt)}$${toHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const salt = fromHex(parts[1]);
  const expectedHex = parts[2];
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERS },
    key,
    256,
  );
  return timingSafeEquals(toHex(new Uint8Array(bits)), expectedHex);
}

function randomShortId(): string {
  const arr = new Uint8Array(4);
  crypto.getRandomValues(arr);
  return toHex(arr);
}

function randomToken(): string {
  const arr = new Uint8Array(32);
  crypto.getRandomValues(arr);
  return toHex(arr);
}

function toPublicUser(u: UserRow) {
  return {
    id: u.id,
    student_id: u.student_id,
    email: u.email,
    name: u.name,
    name_en: u.name_en,
    role: u.role,
    is_admin: Boolean(u.is_admin),
    is_lab_member: u.is_lab_member !== 0,
    year: u.year,
    focus: u.focus,
    homepage: u.homepage,
    bio: u.bio,
    status: u.status,
    member_id: u.member_id,
    created_at: u.created_at,
    reviewed_at: u.reviewed_at,
    review_note: u.review_note,
  };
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
  return base.replace(/[:*?"<>|\u0000-\u001f]/g, '_').trim() || 'unnamed';
}

function extOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function toAsciiSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function splitList(raw: string, maxItems = 6): string[] {
  return raw
    .split(/[,，、;；]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

function safeHttpUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s.slice(0, 300) : '';
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function ghFetch(env: Env, path: string, init: RequestInit = {}): Promise<Response> {
  const url = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}${path}`;
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'lab-submit/2.0',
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

async function getAuthenticatedUser(request: Request, env: Env): Promise<UserRow | null> {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const rawToken = auth.slice(7).trim();
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?1 AND s.expires_at > ?2`,
  )
    .bind(tokenHash, nowIso)
    .first<UserRow>();

  if (!row || row.status !== 'approved') return null;
  return row;
}

async function isAdminAuthorized(request: Request, env: Env): Promise<boolean> {
  const adminHeader = (request.headers.get('X-Admin-Passcode') || '').trim();
  const expected = env.ADMIN_PASSCODE || env.SUBMIT_PASSCODE;
  if (adminHeader && expected && (await timingSafeEquals(adminHeader, expected))) {
    return true;
  }
  const user = await getAuthenticatedUser(request, env);
  return Boolean(user && user.is_admin === 1);
}

async function createMemberJsonPR(
  env: Env,
  memberInput: {
    name: string;
    name_en: string;
    role: string;
    year: string;
    focus: string[];
    email: string;
    homepage: string;
    bio: string;
    student_id?: string;
    sourceLabel: string;
    forceDirect?: boolean;
  },
): Promise<{ mode: 'pr' | 'direct'; memberId: string; prNumber?: number }> {
  const roleInfo = ROLE_META[memberInput.role] || ROLE_META.Master;
  const baseBranch = env.GITHUB_BRANCH || 'main';
  const shortId = randomShortId();
  let memberId = toAsciiSlug(memberInput.name_en) || `m-${shortId}`;

  const checkRes = await ghFetch(
    env,
    `/contents/${encodeURIComponent(`data/members/${memberId}.json`).replace(/%2F/g, '/')}?ref=${encodeURIComponent(baseBranch)}`,
  );
  if (checkRes.status === 200) {
    memberId = `${memberId}-${shortId.slice(0, 4)}`;
  }

  // Note: Never write student_id to public repo member JSON to protect privacy.
  const memberObj = {
    id: memberId,
    name: memberInput.name,
    name_en: memberInput.name_en || memberInput.name,
    role: memberInput.role,
    role_zh: roleInfo.role_zh,
    role_en: roleInfo.role_en,
    status: roleInfo.status,
    year: memberInput.year,
    focus: memberInput.focus,
    focus_en: memberInput.focus,
    email: '', // Keep member email private in D1 instead of publishing in public repo
    homepage: memberInput.homepage,
    github: '',
    bio: memberInput.bio,
    bio_en: memberInput.bio,
  };

  const filePath = `data/members/${memberId}.json`;
  const refData = await ghJson<{ object: { sha: string } }>(
    env,
    `/git/ref/heads/${encodeURIComponent(baseBranch)}`,
  );
  const parentSha = refData.object.sha;
  const parentCommit = await ghJson<{ tree: { sha: string } }>(
    env,
    `/git/commits/${parentSha}`,
  );
  const blob = await ghJson<{ sha: string }>(env, '/git/blobs', {
    method: 'POST',
    body: JSON.stringify({
      content: JSON.stringify(memberObj, null, 2) + '\n',
      encoding: 'utf-8',
    }),
  });
  const newTree = await ghJson<{ sha: string }>(env, '/git/trees', {
    method: 'POST',
    body: JSON.stringify({
      base_tree: parentCommit.tree.sha,
      tree: [{ path: filePath, mode: '100644', type: 'blob', sha: blob.sha }],
    }),
  });
  const newCommit = await ghJson<{ sha: string }>(env, '/git/commits', {
    method: 'POST',
    body: JSON.stringify({
      message: `member: add ${memberInput.name} (${memberId})`,
      tree: newTree.sha,
      parents: [parentSha],
    }),
  });

  const autoMerge = memberInput.forceDirect || String(env.AUTO_MERGE || 'false').toLowerCase() === 'true';
  if (autoMerge) {
    await ghJson(env, `/git/refs/heads/${encodeURIComponent(baseBranch)}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: newCommit.sha }),
    });
    return { mode: 'direct', memberId };
  }

  const targetBranch = `member/${memberId}-${shortId.slice(0, 4)}`;
  await ghJson(env, '/git/refs', {
    method: 'POST',
    body: JSON.stringify({ ref: `refs/heads/${targetBranch}`, sha: newCommit.sha }),
  });
  const pr = await ghJson<{ number: number }>(env, '/pulls', {
    method: 'POST',
    body: JSON.stringify({
      title: `新成员档案：${roleInfo.role_zh} ${memberInput.name}`,
      head: targetBranch,
      base: baseBranch,
      body: [
        `本 PR 由 ${memberInput.sourceLabel} 自动创建（独立 JSON 文件，零并发冲突；学号与邮箱仅保存在私有 D1 数据库中，不写入公开仓库）。`,
        '',
        `- **姓名**：${memberInput.name}${memberInput.name_en ? ` (${memberInput.name_en})` : ''}`,
        `- **身份**：${roleInfo.role_zh}`,
        memberInput.year ? `- **加入年份**：${memberInput.year}` : '',
        memberInput.focus.length ? `- **研究方向**：${memberInput.focus.join('、')}` : '',
        memberInput.homepage ? `- **主页**：${memberInput.homepage}` : '',
        memberInput.bio ? `- **简介**：${memberInput.bio}` : '',
        `- **档案文件**：\`${filePath}\``,
      ]
        .filter(Boolean)
        .join('\n'),
    }),
  });

  return { mode: 'pr', memberId, prNumber: pr.number };
}

/* ==================== Auth Routes ==================== */

async function handleRegister(request: Request, env: Env, origin: string | null): Promise<Response> {
  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: '请求格式错误，请使用 JSON 提交。' }, 400, origin, env);
  }

  const name = String(payload.name || '').trim().slice(0, 40);
  const studentId = String(payload.student_id || '').trim().slice(0, 40);
  const email = String(payload.email || '').trim().toLowerCase().slice(0, 120);
  const password = String(payload.password || '');
  const nameEn = String(payload.name_en || '').trim().slice(0, 60);
  const role = String(payload.role || 'Master').trim();
  const isLabMember = payload.is_lab_member === false || payload.is_lab_member === 0 ? 0 : 1;
  const yearRaw = String(payload.year || '').trim();
  const year = /^\d{4}$/.test(yearRaw) ? yearRaw : '';
  const focus = splitList(String(payload.focus || '')).join('，');
  const homepage = safeHttpUrl(String(payload.homepage || ''));
  const bio = String(payload.bio || '').trim().slice(0, 400);

  if (!name) return jsonResponse({ ok: false, error: '请填写姓名。' }, 400, origin, env);
  if (!studentId) return jsonResponse({ ok: false, error: '请填写学号。' }, 400, origin, env);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ ok: false, error: '请填写有效的邮箱地址。' }, 400, origin, env);
  }
  if (password.length < 6) {
    return jsonResponse({ ok: false, error: '登录密码至少需要 6 位字符。' }, 400, origin, env);
  }
  if (!ROLE_META[role]) {
    return jsonResponse({ ok: false, error: '请选择有效的成员身份。' }, 400, origin, env);
  }
  if (String(payload.homepage || '').trim() && !homepage) {
    return jsonResponse({ ok: false, error: '个人主页请填写以 http:// 或 https:// 开头的链接。' }, 400, origin, env);
  }

  // Explicit duplicate checks with exact user-facing error messages
  const dupStudent = await env.DB.prepare('SELECT id FROM users WHERE student_id = ?1')
    .bind(studentId)
    .first<{ id: string }>();
  if (dupStudent) {
    return jsonResponse(
      { ok: false, field: 'student_id', error: '该学号已注册' },
      409,
      origin,
      env,
    );
  }

  const dupEmail = await env.DB.prepare('SELECT id FROM users WHERE email = ?1')
    .bind(email)
    .first<{ id: string }>();
  if (dupEmail) {
    return jsonResponse(
      { ok: false, field: 'email', error: '该邮箱已注册' },
      409,
      origin,
      env,
    );
  }

  const id = `u-${randomShortId()}${randomShortId()}`;
  const passwordHash = await hashPassword(password);
  const nowIso = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO users (
        id, student_id, email, name, name_en, role, is_admin, is_lab_member, year, focus, homepage, bio,
        password_hash, status, member_id, created_at, reviewed_at, review_note
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, ?8, ?9, ?10, ?11, ?12, 'pending', '', ?13, '', '')`,
    )
      .bind(id, studentId, email, name, nameEn, role, isLabMember, year, focus, homepage, bio, passwordHash, nowIso)
      .run();
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg.includes('student_id')) {
      return jsonResponse({ ok: false, field: 'student_id', error: '该学号已注册' }, 409, origin, env);
    }
    if (msg.includes('email')) {
      return jsonResponse({ ok: false, field: 'email', error: '该邮箱已注册' }, 409, origin, env);
    }
    return jsonResponse({ ok: false, error: '注册提交失败，请稍后重试。' }, 500, origin, env);
  }

  return jsonResponse(
    {
      ok: true,
      userId: id,
      message: '注册申请已提交！管理员审核通过后即可使用该邮箱正式登录。',
    },
    201,
    origin,
    env,
  );
}

async function handleLogin(request: Request, env: Env, origin: string | null): Promise<Response> {
  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);
  }

  const email = String(payload.email || '').trim().toLowerCase();
  const password = String(payload.password || '');

  if (!email || !password) {
    return jsonResponse({ ok: false, error: '请输入邮箱和密码。' }, 400, origin, env);
  }

  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?1')
    .bind(email)
    .first<UserRow>();

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return jsonResponse({ ok: false, error: '邮箱或密码不正确。' }, 401, origin, env);
  }

  if (user.status === 'pending') {
    return jsonResponse(
      { ok: false, status: 'pending', error: '您的注册申请正在等待管理员审核，审核通过后即可正式登录。' },
      403,
      origin,
      env,
    );
  }
  if (user.status === 'rejected') {
    return jsonResponse(
      {
        ok: false,
        status: 'rejected',
        error: user.review_note
          ? `您的注册申请未通过：${user.review_note}`
          : '您的注册申请未通过审核，如需协助请联系管理员。',
      },
      403,
      origin,
      env,
    );
  }
  if (user.status === 'disabled') {
    return jsonResponse(
      { ok: false, status: 'disabled', error: '该账号已被停用，请联系管理员。' },
      403,
      origin,
      env,
    );
  }

  const rawToken = randomToken();
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400 * 1000);

  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)',
  )
    .bind(tokenHash, user.id, expires.toISOString(), now.toISOString())
    .run();

  return jsonResponse(
    {
      ok: true,
      token: rawToken,
      expiresAt: expires.toISOString(),
      user: toPublicUser(user),
    },
    200,
    origin,
    env,
  );
}

async function handleLogout(request: Request, env: Env, origin: string | null): Promise<Response> {
  const auth = request.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ')) {
    const tokenHash = await sha256Hex(auth.slice(7).trim());
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(tokenHash).run();
  }
  return jsonResponse({ ok: true }, 200, origin, env);
}

/* ==================== Admin Routes ==================== */

async function handleAdminVerify(request: Request, env: Env, origin: string | null): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '管理员口令不正确。' }, 401, origin, env);
  }
  return jsonResponse({ ok: true }, 200, origin, env);
}

const DEMO_SEED_IDS = new Set(['chen-ming', 'zhang-san', 'li-si', 'wang-wu']);

function buildPublicMemberJson(user: {
  memberId: string;
  name: string;
  name_en: string;
  role: string;
  year: string;
  focus: string[];
  homepage: string;
  bio: string;
}) {
  const roleInfo = ROLE_META[user.role] || ROLE_META.Master;
  return {
    id: user.memberId,
    name: user.name,
    name_en: user.name_en || user.name,
    role: user.role,
    role_zh: roleInfo.role_zh,
    role_en: roleInfo.role_en,
    status: roleInfo.status,
    year: user.year,
    focus: user.focus,
    focus_en: user.focus,
    email: '', // Keep member email private in D1
    homepage: user.homepage,
    github: '',
    bio: user.bio,
    bio_en: user.bio,
  };
}

/**
 * Reconciles GitHub `data/members/*.json` against D1 `users` (approved + is_lab_member=1).
 * - Creates/updates missing member cards for approved lab members directly on `main`.
 * - Deletes any orphan card file not backed by an approved lab member (preserving 4 demo seeds).
 * - Performs a single atomic Git Data API commit only when changes are needed.
 */
async function reconcileMemberCards(
  env: Env,
): Promise<{ added: string[]; removed: string[]; error?: string }> {
  const added: string[] = [];
  const removed: string[] = [];
  if (!env.GITHUB_TOKEN) return { added, removed };

  try {
    const { results: allUsers } = await env.DB.prepare('SELECT * FROM users').all<UserRow>();
    const activeMembers = allUsers.filter((u) => u.status === 'approved' && u.is_lab_member !== 0);
    const inactiveWithCard = allUsers.filter(
      (u) => (u.status !== 'approved' || u.is_lab_member === 0) && Boolean(u.member_id),
    );

    const baseBranch = env.GITHUB_BRANCH || 'main';
    const listRes = await ghFetch(
      env,
      `/contents/data/members?ref=${encodeURIComponent(baseBranch)}`,
    );
    const existingFiles: { name: string; path: string; sha: string }[] =
      listRes.status === 200 ? ((await listRes.json()) as any[]) : [];
    const existingJsonFiles = existingFiles.filter((f) => f.name.endsWith('.json'));
    const existingMap = new Map(existingJsonFiles.map((f) => [f.name.slice(0, -5), f]));

    const validIds = new Set<string>();
    const treeEntries: { path: string; mode: string; type: string; sha: string | null }[] = [];

    // Ensure every approved lab member has a card file and member_id in D1
    const takenIds = new Set<string>(existingMap.keys());
    for (const u of activeMembers) {
      let memberId = (u.member_id || '').trim();
      if (!memberId) {
        const base = toAsciiSlug(u.name_en) || `m-${randomShortId()}`;
        memberId = takenIds.has(base) || DEMO_SEED_IDS.has(base)
          ? `${base}-${randomShortId().slice(0, 4)}`
          : base;
        await env.DB.prepare('UPDATE users SET member_id = ?1 WHERE id = ?2')
          .bind(memberId, u.id)
          .run();
      }
      takenIds.add(memberId);
      validIds.add(memberId);

      if (!existingMap.has(memberId)) {
        const memberObj = buildPublicMemberJson({
          memberId,
          name: u.name,
          name_en: u.name_en,
          role: u.role,
          year: u.year,
          focus: splitList(u.focus),
          homepage: u.homepage,
          bio: u.bio,
        });
        const blob = await ghJson<{ sha: string }>(env, '/git/blobs', {
          method: 'POST',
          body: JSON.stringify({
            content: JSON.stringify(memberObj, null, 2) + '\n',
            encoding: 'utf-8',
          }),
        });
        treeEntries.push({
          path: `data/members/${memberId}.json`,
          mode: '100644',
          type: 'blob',
          sha: blob.sha,
        });
        added.push(memberId);
      }
    }

    // Clear stale member_id on non-member / disabled / rejected / pending users
    for (const u of inactiveWithCard) {
      await env.DB.prepare('UPDATE users SET member_id = "" WHERE id = ?1').bind(u.id).run();
    }

    // Delete every orphan card file not belonging to an approved lab member (or demo seed)
    for (const [id, file] of existingMap.entries()) {
      if (!validIds.has(id) && !DEMO_SEED_IDS.has(id)) {
        treeEntries.push({
          path: file.path,
          mode: '100644',
          type: 'blob',
          sha: null,
        });
        removed.push(id);
      }
    }

    if (treeEntries.length === 0) return { added, removed };

    const refData = await ghJson<{ object: { sha: string } }>(
      env,
      `/git/ref/heads/${encodeURIComponent(baseBranch)}`,
    );
    const parentSha = refData.object.sha;
    const parentCommit = await ghJson<{ tree: { sha: string } }>(
      env,
      `/git/commits/${parentSha}`,
    );
    const newTree = await ghJson<{ sha: string }>(env, '/git/trees', {
      method: 'POST',
      body: JSON.stringify({
        base_tree: parentCommit.tree.sha,
        tree: treeEntries,
      }),
    });
    const summaryParts: string[] = [];
    if (added.length) summaryParts.push(`add ${added.join(',')}`);
    if (removed.length) summaryParts.push(`remove ${removed.join(',')}`);
    const newCommit = await ghJson<{ sha: string }>(env, '/git/commits', {
      method: 'POST',
      body: JSON.stringify({
        message: `chore(members): reconcile cards (${summaryParts.join('; ')})`,
        tree: newTree.sha,
        parents: [parentSha],
      }),
    });
    await ghJson(env, `/git/refs/heads/${encodeURIComponent(baseBranch)}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: newCommit.sha }),
    });

    return { added, removed };
  } catch (err: any) {
    return { added, removed, error: String(err?.message || '').slice(0, 160) };
  }
}

async function handlePublicMembers(env: Env, origin: string | null): Promise<Response> {
  const roleRank: Record<string, number> = {
    PI: 1,
    Postdoc: 2,
    PhD: 3,
    Master: 4,
    Undergrad: 5,
    Member: 6,
    Alumni: 7,
  };
  const { results } = await env.DB.prepare(
    `SELECT id, member_id, name, name_en, role, year, focus, homepage, bio
     FROM users
     WHERE status = 'approved' AND is_lab_member != 0`,
  ).all<Pick<UserRow, 'id' | 'member_id' | 'name' | 'name_en' | 'role' | 'year' | 'focus' | 'homepage' | 'bio'>>();

  // Strictly expose ONLY public profile fields (never student_id, email, password_hash).
  const members = results.map((u) => {
    const roleInfo = ROLE_META[u.role] || ROLE_META.Master;
    const focus = splitList(u.focus);
    return {
      id: (u.member_id || u.id).trim(),
      name: u.name,
      name_en: u.name_en || u.name,
      role: u.role,
      role_zh: roleInfo.role_zh,
      role_en: roleInfo.role_en,
      status: roleInfo.status,
      year: u.year || '',
      focus,
      focus_en: focus,
      homepage: u.homepage || '',
      bio: u.bio || '',
      bio_en: u.bio || '',
    };
  });

  members.sort((a, b) => {
    const sa = a.status === 'alumni' ? 1 : 0;
    const sb = b.status === 'alumni' ? 1 : 0;
    if (sa !== sb) return sa - sb;
    const ra = roleRank[a.role] ?? 6;
    const rb = roleRank[b.role] ?? 6;
    if (ra !== rb) return ra - rb;
    if (a.year && b.year && a.year !== b.year) return a.year.localeCompare(b.year);
    return a.name.localeCompare(b.name, 'zh');
  });

  return jsonResponse({ ok: true, members }, 200, origin, env);
}

async function handleAdminListUsers(request: Request, env: Env, origin: string | null): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '无管理员权限。' }, 401, origin, env);
  }
  const { results } = await env.DB.prepare(
    `SELECT * FROM users ORDER BY
      CASE status WHEN 'pending' THEN 1 WHEN 'approved' THEN 2 WHEN 'rejected' THEN 3 ELSE 4 END,
      created_at DESC`,
  ).all<UserRow>();
  return jsonResponse({ ok: true, users: results.map(toPublicUser) }, 200, origin, env);
}

async function handleAdminApprove(
  request: Request,
  env: Env,
  origin: string | null,
  userId: string,
): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '无管理员权限。' }, 401, origin, env);
  }
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?1')
    .bind(userId)
    .first<UserRow>();
  if (!user) return jsonResponse({ ok: false, error: '未找到该用户。' }, 404, origin, env);

  const shouldShowCard = user.is_lab_member !== 0;
  const memberId = shouldShowCard
    ? (user.member_id || toAsciiSlug(user.name_en) || `m-${randomShortId()}`)
    : '';

  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE users SET status = 'approved', member_id = ?1, reviewed_at = ?2, review_note = '' WHERE id = ?3`,
  )
    .bind(memberId, nowIso, userId)
    .run();

  return jsonResponse(
    {
      ok: true,
      memberId,
      message: shouldShowCard
        ? '已通过审核，该成员卡片已实时显示在「课题组成员」页面！'
        : '已通过审核（非课题组成员，不展示成员卡片）。',
    },
    200,
    origin,
    env,
  );
}

async function handleAdminReject(
  request: Request,
  env: Env,
  origin: string | null,
  userId: string,
): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '无管理员权限。' }, 401, origin, env);
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const note = String(body.note || '').trim().slice(0, 200);
  const nowIso = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE users SET status = 'rejected', member_id = '', reviewed_at = ?1, review_note = ?2 WHERE id = ?3`,
  )
    .bind(nowIso, note, userId)
    .run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run();
  return jsonResponse({ ok: true, message: '已驳回该申请，成员页已实时同步。' }, 200, origin, env);
}

async function handleAdminUpdateEmail(
  request: Request,
  env: Env,
  origin: string | null,
  userId: string,
): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '无管理员权限。' }, 401, origin, env);
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const newEmail = String(body.email || '').trim().toLowerCase().slice(0, 120);
  if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    return jsonResponse({ ok: false, error: '新邮箱格式不正确。' }, 400, origin, env);
  }
  const dup = await env.DB.prepare('SELECT id FROM users WHERE email = ?1 AND id != ?2')
    .bind(newEmail, userId)
    .first<{ id: string }>();
  if (dup) {
    return jsonResponse({ ok: false, error: '该邮箱已注册' }, 409, origin, env);
  }
  await env.DB.prepare('UPDATE users SET email = ?1 WHERE id = ?2').bind(newEmail, userId).run();
  return jsonResponse({ ok: true, email: newEmail, message: '绑定邮箱已更新。' }, 200, origin, env);
}

async function handleAdminCreateUser(
  request: Request,
  env: Env,
  origin: string | null,
): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '无管理员权限。' }, 401, origin, env);
  }
  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);
  }

  const name = String(payload.name || '').trim().slice(0, 40);
  const studentId = String(payload.student_id || '').trim().slice(0, 40);
  const email = String(payload.email || '').trim().toLowerCase().slice(0, 120);
  const password = String(payload.password || '');
  const nameEn = String(payload.name_en || '').trim().slice(0, 60);
  const role = String(payload.role || 'Master').trim();
  const status = String(payload.status || 'approved').trim();
  const isLabMember = payload.is_lab_member === false || payload.is_lab_member === 0 ? 0 : 1;
  const yearRaw = String(payload.year || '').trim();
  const year = /^\d{4}$/.test(yearRaw) ? yearRaw : '';
  const focus = splitList(String(payload.focus || '')).join('，');
  const homepage = safeHttpUrl(String(payload.homepage || ''));
  const bio = String(payload.bio || '').trim().slice(0, 400);

  if (!name) return jsonResponse({ ok: false, error: '请填写姓名。' }, 400, origin, env);
  if (!studentId) return jsonResponse({ ok: false, error: '请填写学号。' }, 400, origin, env);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ ok: false, error: '请填写有效的邮箱地址。' }, 400, origin, env);
  }
  if (password.length < 6) {
    return jsonResponse({ ok: false, error: '初始密码至少需要 6 位字符。' }, 400, origin, env);
  }
  if (!ROLE_META[role]) return jsonResponse({ ok: false, error: '请选择有效的成员身份。' }, 400, origin, env);
  if (!['pending', 'approved', 'rejected', 'disabled'].includes(status)) {
    return jsonResponse({ ok: false, error: '无效的账号状态。' }, 400, origin, env);
  }
  if (String(payload.homepage || '').trim() && !homepage) {
    return jsonResponse({ ok: false, error: '个人主页请填写以 http:// 或 https:// 开头的链接。' }, 400, origin, env);
  }

  const dupStudent = await env.DB.prepare('SELECT id FROM users WHERE student_id = ?1')
    .bind(studentId)
    .first<{ id: string }>();
  if (dupStudent) {
    return jsonResponse({ ok: false, field: 'student_id', error: '该学号已注册' }, 409, origin, env);
  }
  const dupEmail = await env.DB.prepare('SELECT id FROM users WHERE email = ?1')
    .bind(email)
    .first<{ id: string }>();
  if (dupEmail) {
    return jsonResponse({ ok: false, field: 'email', error: '该邮箱已注册' }, 409, origin, env);
  }

  const id = `u-${randomShortId()}${randomShortId()}`;
  const passwordHash = await hashPassword(password);
  const nowIso = new Date().toISOString();
  const memberId =
    status === 'approved' && isLabMember === 1
      ? toAsciiSlug(nameEn) || `m-${randomShortId()}`
      : '';

  await env.DB.prepare(
    `INSERT INTO users (
      id, student_id, email, name, name_en, role, is_admin, is_lab_member, year, focus, homepage, bio,
      password_hash, status, member_id, created_at, reviewed_at, review_note
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, '')`,
  )
    .bind(
      id,
      studentId,
      email,
      name,
      nameEn,
      role,
      isLabMember,
      year,
      focus,
      homepage,
      bio,
      passwordHash,
      status,
      memberId,
      nowIso,
      status === 'pending' ? '' : nowIso,
    )
    .run();

  const created = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(id).first<UserRow>();
  return jsonResponse(
    {
      ok: true,
      user: created ? toPublicUser(created) : undefined,
      message:
        status === 'approved' && isLabMember === 1
          ? '已新增用户，成员卡片已实时显示在「课题组成员」页面。'
          : '已新增用户。',
    },
    201,
    origin,
    env,
  );
}

async function handleAdminUpdateUser(
  request: Request,
  env: Env,
  origin: string | null,
  userId: string,
): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '无管理员权限。' }, 401, origin, env);
  }
  const existing = await env.DB.prepare('SELECT * FROM users WHERE id = ?1')
    .bind(userId)
    .first<UserRow>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该用户。' }, 404, origin, env);

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);
  }

  const name = payload.name !== undefined ? String(payload.name).trim().slice(0, 40) : existing.name;
  const studentId = payload.student_id !== undefined ? String(payload.student_id).trim().slice(0, 40) : existing.student_id;
  const email = payload.email !== undefined ? String(payload.email).trim().toLowerCase().slice(0, 120) : existing.email;
  const nameEn = payload.name_en !== undefined ? String(payload.name_en).trim().slice(0, 60) : existing.name_en;
  const role = payload.role !== undefined ? String(payload.role).trim() : existing.role;
  const status = payload.status !== undefined ? String(payload.status).trim() : existing.status;
  const isLabMember =
    payload.is_lab_member !== undefined
      ? payload.is_lab_member === false || payload.is_lab_member === 0
        ? 0
        : 1
      : existing.is_lab_member;
  const yearRaw = payload.year !== undefined ? String(payload.year).trim() : existing.year;
  const year = yearRaw === '' || /^\d{4}$/.test(yearRaw) ? yearRaw : existing.year;
  const focus = payload.focus !== undefined ? splitList(String(payload.focus)).join('，') : existing.focus;
  const homepageRaw = payload.homepage !== undefined ? String(payload.homepage).trim() : existing.homepage;
  const homepage = homepageRaw ? safeHttpUrl(homepageRaw) : '';
  const bio = payload.bio !== undefined ? String(payload.bio).trim().slice(0, 400) : existing.bio;
  const newPassword = payload.password !== undefined ? String(payload.password) : '';

  if (!name) return jsonResponse({ ok: false, error: '姓名不能为空。' }, 400, origin, env);
  if (!studentId) return jsonResponse({ ok: false, error: '学号不能为空。' }, 400, origin, env);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ ok: false, error: '邮箱格式不正确。' }, 400, origin, env);
  }
  if (!ROLE_META[role]) return jsonResponse({ ok: false, error: '请选择有效的成员身份。' }, 400, origin, env);
  if (!['pending', 'approved', 'rejected', 'disabled'].includes(status)) {
    return jsonResponse({ ok: false, error: '无效的账号状态。' }, 400, origin, env);
  }
  if (homepageRaw && !homepage) {
    return jsonResponse({ ok: false, error: '个人主页请填写以 http:// 或 https:// 开头的链接。' }, 400, origin, env);
  }
  if (newPassword && newPassword.length < 6) {
    return jsonResponse({ ok: false, error: '新密码至少需要 6 位字符。' }, 400, origin, env);
  }

  const dupStudent = await env.DB.prepare('SELECT id FROM users WHERE student_id = ?1 AND id != ?2')
    .bind(studentId, userId)
    .first<{ id: string }>();
  if (dupStudent) {
    return jsonResponse({ ok: false, field: 'student_id', error: '该学号已注册' }, 409, origin, env);
  }
  const dupEmail = await env.DB.prepare('SELECT id FROM users WHERE email = ?1 AND id != ?2')
    .bind(email, userId)
    .first<{ id: string }>();
  if (dupEmail) {
    return jsonResponse({ ok: false, field: 'email', error: '该邮箱已注册' }, 409, origin, env);
  }

  const memberId =
    status === 'approved' && isLabMember === 1
      ? existing.member_id || toAsciiSlug(nameEn) || `m-${randomShortId()}`
      : '';

  const passwordHash = newPassword ? await hashPassword(newPassword) : existing.password_hash;
  const reviewedAt =
    status !== existing.status && status !== 'pending' ? new Date().toISOString() : existing.reviewed_at;

  await env.DB.prepare(
    `UPDATE users SET
      student_id = ?1, email = ?2, name = ?3, name_en = ?4, role = ?5,
      is_lab_member = ?6, year = ?7, focus = ?8, homepage = ?9, bio = ?10,
      password_hash = ?11, status = ?12, member_id = ?13, reviewed_at = ?14
     WHERE id = ?15`,
  )
    .bind(
      studentId,
      email,
      name,
      nameEn,
      role,
      isLabMember,
      year,
      focus,
      homepage,
      bio,
      passwordHash,
      status,
      memberId,
      reviewedAt,
      userId,
    )
    .run();

  if (status !== 'approved') {
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run();
  }

  const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(userId).first<UserRow>();
  return jsonResponse(
    {
      ok: true,
      user: updated ? toPublicUser(updated) : undefined,
      message: '用户信息已更新，成员页已实时同步。',
    },
    200,
    origin,
    env,
  );
}

async function handleAdminDeleteUser(
  request: Request,
  env: Env,
  origin: string | null,
  userId: string,
): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '无管理员权限。' }, 401, origin, env);
  }
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run();
  await env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(userId).run();
  return jsonResponse(
    {
      ok: true,
      message: '已删除该账号，成员页已实时移除对应卡片。',
    },
    200,
    origin,
    env,
  );
}

/* ==================== Legacy / Direct Member Apply ==================== */

async function handleMemberApply(request: Request, env: Env, origin: string | null): Promise<Response> {
  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: '请求格式错误，请使用 JSON 提交。' }, 400, origin, env);
  }

  const authed = await getAuthenticatedUser(request, env);
  const passcode = String(payload.passcode || '').trim();
  const passOk = passcode && (await timingSafeEquals(passcode, env.SUBMIT_PASSCODE));
  if (!authed && !passOk) {
    return jsonResponse({ ok: false, error: '请先登录已通过审核的课题组账号。' }, 401, origin, env);
  }

  const name = String(payload.name || authed?.name || '').trim().slice(0, 40);
  const nameEn = String(payload.name_en || authed?.name_en || '').trim().slice(0, 60);
  const roleKey = String(payload.role || authed?.role || '').trim();
  const yearRaw = String(payload.year || authed?.year || '').trim();
  const year = /^\d{4}$/.test(yearRaw) ? yearRaw : '';
  const focus = splitList(String(payload.focus || authed?.focus || ''));
  const homepage = safeHttpUrl(String(payload.homepage || authed?.homepage || ''));
  const bio = String(payload.bio || authed?.bio || '').trim().slice(0, 400);

  if (!name) return jsonResponse({ ok: false, error: '请填写姓名。' }, 400, origin, env);
  if (!ROLE_META[roleKey]) return jsonResponse({ ok: false, error: '请选择有效的成员身份。' }, 400, origin, env);

  try {
    const res = await createMemberJsonPR(env, {
      name,
      name_en: nameEn,
      role: roleKey,
      year,
      focus,
      email: '',
      homepage,
      bio,
      sourceLabel: '课题组网页端 `/members/join` 申请',
    });
    return jsonResponse(
      {
        ok: true,
        ...res,
        message: res.prNumber
          ? `申请已提交！编号 #${res.prNumber}，管理员审核合并后约 1–2 分钟即可上线。`
          : '入组档案已添加！约 1–2 分钟后即可在「课题组成员」页面看到。',
      },
      200,
      origin,
      env,
    );
  } catch (err: any) {
    return jsonResponse(
      { ok: false, error: '服务器提交申请失败，请稍后重试。', detail: String(err?.message || '').slice(0, 200) },
      502,
      origin,
      env,
    );
  }
}

/* ==================== Report Upload ==================== */

async function handleReportUpload(request: Request, env: Env, origin: string | null): Promise<Response> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ ok: false, error: '无法解析表单数据，请使用 multipart/form-data。' }, 400, origin, env);
  }

  // Prefer authenticated member session; fallback to legacy SUBMIT_PASSCODE
  const authed = await getAuthenticatedUser(request, env);
  const passcode = String(form.get('passcode') || '').trim();
  const passOk = passcode && (await timingSafeEquals(passcode, env.SUBMIT_PASSCODE));

  if (!authed && !passOk) {
    return jsonResponse(
      { ok: false, error: '游客仅支持在线查看成员与成果列表，请先登录课题组成员账号后再上传汇报。' },
      401,
      origin,
      env,
    );
  }
  if (authed && authed.is_lab_member === 0 && !passOk) {
    return jsonResponse(
      { ok: false, error: '当前账号为非课题组成员，仅支持在线查看内容，不可上传汇报。' },
      403,
      origin,
      env,
    );
  }

  const date = String(form.get('date') || '').trim();
  const speaker = String(form.get('speaker') || authed?.name || '').trim();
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
    if (safeName.toLowerCase() === 'meta.json') continue;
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

  const tags = splitList(tagsRaw, 8);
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
    const refData = await ghJson<{ object: { sha: string } }>(
      env,
      `/git/ref/heads/${encodeURIComponent(baseBranch)}`,
    );
    const parentSha = refData.object.sha;
    const parentCommit = await ghJson<{ tree: { sha: string } }>(
      env,
      `/git/commits/${parentSha}`,
    );

    const metaObj = {
      title,
      ...(titleEn ? { title_en: titleEn } : {}),
      speaker,
      ...(authed?.member_id ? { speakerId: authed.member_id } : {}),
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

    const newTree = await ghJson<{ sha: string }>(env, '/git/trees', {
      method: 'POST',
      body: JSON.stringify({ base_tree: parentCommit.tree.sha, tree: treeEntries }),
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

    await ghJson(env, '/git/refs', {
      method: 'POST',
      body: JSON.stringify({ ref: `refs/heads/${targetBranch}`, sha: newCommit.sha }),
    });

    const pr = await ghJson<{ number: number }>(env, '/pulls', {
      method: 'POST',
      body: JSON.stringify({
        title: `组会汇报：${date} ${speaker} - ${title}`,
        head: targetBranch,
        base: baseBranch,
        body: [
          authed
            ? `本 PR 由已认证成员 **${authed.name}** 通过网页端 \`/submit\` 自动创建。`
            : '本 PR 由课题组网页端 `/submit` 安全中转自动创建。',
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
}

/* ==================== D1 Content CRUD (Schedules / Publications / Resources) ==================== */

async function requireLabMemberOrAdmin(
  request: Request,
  env: Env,
): Promise<{ ok: true; actor: string; isAdmin: boolean } | { ok: false; status: number; error: string }> {
  const adminOk = await isAdminAuthorized(request, env);
  if (adminOk) {
    const user = await getAuthenticatedUser(request, env);
    return { ok: true, actor: user?.name || '管理员', isAdmin: true };
  }
  const user = await getAuthenticatedUser(request, env);
  if (!user) {
    return { ok: false, status: 401, error: '请先登录课题组成员账号后再新增。' };
  }
  if (user.is_lab_member === 0) {
    return { ok: false, status: 403, error: '当前账号为非课题组成员，仅可查看，不可新增。' };
  }
  return { ok: true, actor: user.name, isAdmin: false };
}

interface ScheduleRow {
  id: string;
  date: string;
  time: string;
  location: string;
  location_en: string;
  title: string;
  title_en: string;
  speakers: string;
  speakers_en: string;
  type: string;
  status: string;
  report_slug: string;
  notes: string;
  notes_en: string;
  created_by: string;
  created_at: string;
}

function toPublicSchedule(r: ScheduleRow) {
  const sp = splitList(r.speakers, 10);
  const spEn = splitList(r.speakers_en, 10);
  return {
    id: r.id,
    date: r.date,
    time: r.time || '',
    location: r.location || '',
    location_en: r.location_en || r.location || '',
    title: r.title,
    title_en: r.title_en || r.title,
    speakers: sp,
    speakers_en: spEn.length ? spEn : sp,
    type: r.type || 'progress',
    status: r.status || 'upcoming',
    reportSlug: r.report_slug || '',
    notes: r.notes || '',
    notes_en: r.notes_en || r.notes || '',
    createdBy: r.created_by || '',
  };
}

async function handleListSchedules(env: Env, origin: string | null) {
  const { results } = await env.DB.prepare(
    'SELECT * FROM schedules ORDER BY date DESC, created_at DESC',
  ).all<ScheduleRow>();
  return jsonResponse({ ok: true, schedules: results.map(toPublicSchedule) }, 200, origin, env);
}

async function handleCreateSchedule(request: Request, env: Env, origin: string | null) {
  const gate = await requireLabMemberOrAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);

  const date = String(body.date || '').trim();
  const title = String(body.title || '').trim().slice(0, 120);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return jsonResponse({ ok: false, error: '日期格式应为 YYYY-MM-DD。' }, 400, origin, env);
  }
  if (!title) return jsonResponse({ ok: false, error: '请填写组会主题。' }, 400, origin, env);

  const id = `sch-${date}-${randomShortId().slice(0, 4)}`;
  const time = String(body.time || '').trim().slice(0, 60);
  const location = String(body.location || '').trim().slice(0, 120);
  const locationEn = String(body.location_en || '').trim().slice(0, 120);
  const titleEn = String(body.title_en || '').trim().slice(0, 160);
  const speakers = Array.isArray(body.speakers)
    ? body.speakers.map((s) => String(s).trim()).filter(Boolean).join('，')
    : splitList(String(body.speakers || ''), 10).join('，');
  const speakersEn = Array.isArray(body.speakers_en)
    ? body.speakers_en.map((s) => String(s).trim()).filter(Boolean).join('，')
    : splitList(String(body.speakers_en || ''), 10).join('，');
  const type = ['paper', 'progress', 'demo', 'guest'].includes(String(body.type || ''))
    ? String(body.type)
    : 'progress';
  const status = String(body.status || '') === 'completed' ? 'completed' : 'upcoming';
  const reportSlug = String(body.reportSlug || body.report_slug || '').trim().slice(0, 80);
  const notes = String(body.notes || '').trim().slice(0, 500);
  const notesEn = String(body.notes_en || '').trim().slice(0, 500);
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO schedules (id, date, time, location, location_en, title, title_en, speakers, speakers_en, type, status, report_slug, notes, notes_en, created_by, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)`,
  )
    .bind(id, date, time, location, locationEn, title, titleEn, speakers, speakersEn, type, status, reportSlug, notes, notesEn, gate.actor, nowIso)
    .run();

  const row = await env.DB.prepare('SELECT * FROM schedules WHERE id = ?1').bind(id).first<ScheduleRow>();
  return jsonResponse({ ok: true, schedule: row ? toPublicSchedule(row) : undefined, message: '日程已新增。' }, 201, origin, env);
}

async function handleUpdateSchedule(request: Request, env: Env, origin: string | null, id: string) {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '仅管理员可修改日程。' }, 401, origin, env);
  }
  const existing = await env.DB.prepare('SELECT * FROM schedules WHERE id = ?1').bind(id).first<ScheduleRow>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该日程。' }, 404, origin, env);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const date = body.date !== undefined ? String(body.date).trim() : existing.date;
  const title = body.title !== undefined ? String(body.title).trim().slice(0, 120) : existing.title;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) {
    return jsonResponse({ ok: false, error: '日期或主题格式不正确。' }, 400, origin, env);
  }
  const time = body.time !== undefined ? String(body.time).trim().slice(0, 60) : existing.time;
  const location = body.location !== undefined ? String(body.location).trim().slice(0, 120) : existing.location;
  const locationEn = body.location_en !== undefined ? String(body.location_en).trim().slice(0, 120) : existing.location_en;
  const titleEn = body.title_en !== undefined ? String(body.title_en).trim().slice(0, 160) : existing.title_en;
  const speakers =
    body.speakers !== undefined
      ? Array.isArray(body.speakers)
        ? body.speakers.map((s) => String(s).trim()).filter(Boolean).join('，')
        : splitList(String(body.speakers), 10).join('，')
      : existing.speakers;
  const speakersEn =
    body.speakers_en !== undefined
      ? Array.isArray(body.speakers_en)
        ? body.speakers_en.map((s) => String(s).trim()).filter(Boolean).join('，')
        : splitList(String(body.speakers_en), 10).join('，')
      : existing.speakers_en;
  const type =
    body.type !== undefined && ['paper', 'progress', 'demo', 'guest'].includes(String(body.type))
      ? String(body.type)
      : existing.type;
  const status =
    body.status !== undefined && ['upcoming', 'completed'].includes(String(body.status))
      ? String(body.status)
      : existing.status;
  const reportSlug =
    body.reportSlug !== undefined || body.report_slug !== undefined
      ? String(body.reportSlug ?? body.report_slug ?? '').trim().slice(0, 80)
      : existing.report_slug;
  const notes = body.notes !== undefined ? String(body.notes).trim().slice(0, 500) : existing.notes;
  const notesEn = body.notes_en !== undefined ? String(body.notes_en).trim().slice(0, 500) : existing.notes_en;

  await env.DB.prepare(
    `UPDATE schedules SET date=?1, time=?2, location=?3, location_en=?4, title=?5, title_en=?6, speakers=?7, speakers_en=?8, type=?9, status=?10, report_slug=?11, notes=?12, notes_en=?13 WHERE id=?14`,
  )
    .bind(date, time, location, locationEn, title, titleEn, speakers, speakersEn, type, status, reportSlug, notes, notesEn, id)
    .run();
  const row = await env.DB.prepare('SELECT * FROM schedules WHERE id = ?1').bind(id).first<ScheduleRow>();
  return jsonResponse({ ok: true, schedule: row ? toPublicSchedule(row) : undefined, message: '日程已更新。' }, 200, origin, env);
}

async function handleDeleteSchedule(request: Request, env: Env, origin: string | null, id: string) {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '仅管理员可删除日程。' }, 401, origin, env);
  }
  await env.DB.prepare('DELETE FROM schedules WHERE id = ?1').bind(id).run();
  return jsonResponse({ ok: true, message: '已删除该日程。' }, 200, origin, env);
}

interface PublicationRow {
  id: string;
  year: number;
  type: string;
  title: string;
  authors: string;
  venue: string;
  tags: string;
  pdf: string;
  code: string;
  doi: string;
  bibtex: string;
  created_by: string;
  created_at: string;
}

function toPublicPublication(p: PublicationRow) {
  return {
    id: p.id,
    year: Number(p.year),
    type: p.type || 'conference',
    title: p.title,
    authors: p.authors || '',
    venue: p.venue || '',
    tags: splitList(p.tags, 8),
    pdf: p.pdf || '',
    code: p.code || '',
    doi: p.doi || '',
    bibtex: p.bibtex || '',
    createdBy: p.created_by || '',
  };
}

async function handleListPublications(env: Env, origin: string | null) {
  const { results } = await env.DB.prepare(
    'SELECT * FROM publications ORDER BY year DESC, created_at DESC',
  ).all<PublicationRow>();
  return jsonResponse({ ok: true, publications: results.map(toPublicPublication) }, 200, origin, env);
}

async function handleCreatePublication(request: Request, env: Env, origin: string | null) {
  const gate = await requireLabMemberOrAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);

  const title = String(body.title || '').trim().slice(0, 300);
  const year = Number(body.year) || new Date().getFullYear();
  if (!title) return jsonResponse({ ok: false, error: '请填写论文标题。' }, 400, origin, env);
  if (year < 1900 || year > 2100) return jsonResponse({ ok: false, error: '年份无效。' }, 400, origin, env);

  const id = `pub-${year}-${randomShortId().slice(0, 6)}`;
  const type = ['conference', 'journal', 'preprint'].includes(String(body.type || ''))
    ? String(body.type)
    : 'conference';
  const authors = String(body.authors || '').trim().slice(0, 500);
  const venue = String(body.venue || '').trim().slice(0, 240);
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t) => String(t).trim()).filter(Boolean).join('，')
    : splitList(String(body.tags || ''), 8).join('，');
  const pdf = safeHttpUrl(String(body.pdf || ''));
  const code = safeHttpUrl(String(body.code || ''));
  const doi = String(body.doi || '').trim().slice(0, 120);
  const bibtex = String(body.bibtex || '').trim().slice(0, 2000);
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO publications (id, year, type, title, authors, venue, tags, pdf, code, doi, bibtex, created_by, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)`,
  )
    .bind(id, year, type, title, authors, venue, tags, pdf, code, doi, bibtex, gate.actor, nowIso)
    .run();

  const row = await env.DB.prepare('SELECT * FROM publications WHERE id = ?1').bind(id).first<PublicationRow>();
  return jsonResponse({ ok: true, publication: row ? toPublicPublication(row) : undefined, message: '科研成果已新增。' }, 201, origin, env);
}

async function handleUpdatePublication(request: Request, env: Env, origin: string | null, id: string) {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '仅管理员可修改科研成果。' }, 401, origin, env);
  }
  const existing = await env.DB.prepare('SELECT * FROM publications WHERE id = ?1').bind(id).first<PublicationRow>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该成果。' }, 404, origin, env);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const title = body.title !== undefined ? String(body.title).trim().slice(0, 300) : existing.title;
  const year = body.year !== undefined ? Number(body.year) : existing.year;
  if (!title || year < 1900 || year > 2100) {
    return jsonResponse({ ok: false, error: '标题或年份无效。' }, 400, origin, env);
  }
  const type =
    body.type !== undefined && ['conference', 'journal', 'preprint'].includes(String(body.type))
      ? String(body.type)
      : existing.type;
  const authors = body.authors !== undefined ? String(body.authors).trim().slice(0, 500) : existing.authors;
  const venue = body.venue !== undefined ? String(body.venue).trim().slice(0, 240) : existing.venue;
  const tags =
    body.tags !== undefined
      ? Array.isArray(body.tags)
        ? body.tags.map((t) => String(t).trim()).filter(Boolean).join('，')
        : splitList(String(body.tags), 8).join('，')
      : existing.tags;
  const pdf = body.pdf !== undefined ? safeHttpUrl(String(body.pdf)) : existing.pdf;
  const code = body.code !== undefined ? safeHttpUrl(String(body.code)) : existing.code;
  const doi = body.doi !== undefined ? String(body.doi).trim().slice(0, 120) : existing.doi;
  const bibtex = body.bibtex !== undefined ? String(body.bibtex).trim().slice(0, 2000) : existing.bibtex;

  await env.DB.prepare(
    `UPDATE publications SET year=?1, type=?2, title=?3, authors=?4, venue=?5, tags=?6, pdf=?7, code=?8, doi=?9, bibtex=?10 WHERE id=?11`,
  )
    .bind(year, type, title, authors, venue, tags, pdf, code, doi, bibtex, id)
    .run();
  const row = await env.DB.prepare('SELECT * FROM publications WHERE id = ?1').bind(id).first<PublicationRow>();
  return jsonResponse({ ok: true, publication: row ? toPublicPublication(row) : undefined, message: '科研成果已更新。' }, 200, origin, env);
}

async function handleDeletePublication(request: Request, env: Env, origin: string | null, id: string) {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '仅管理员可删除科研成果。' }, 401, origin, env);
  }
  await env.DB.prepare('DELETE FROM publications WHERE id = ?1').bind(id).run();
  return jsonResponse({ ok: true, message: '已删除该成果。' }, 200, origin, env);
}

interface ResourceRow {
  id: string;
  category: string;
  category_en: string;
  title: string;
  title_en: string;
  desc: string;
  desc_en: string;
  url: string;
  internal: number;
  sort_order: number;
  created_by: string;
  created_at: string;
}

function toPublicResource(r: ResourceRow) {
  return {
    id: r.id,
    category: r.category,
    category_en: r.category_en || r.category,
    title: r.title,
    title_en: r.title_en || r.title,
    desc: r.desc || '',
    desc_en: r.desc_en || r.desc || '',
    url: r.url,
    internal: Boolean(r.internal),
    sortOrder: Number(r.sort_order ?? 100),
    createdBy: r.created_by || '',
  };
}

async function handleListResources(env: Env, origin: string | null) {
  const { results } = await env.DB.prepare(
    'SELECT * FROM resources ORDER BY sort_order ASC, created_at ASC',
  ).all<ResourceRow>();
  return jsonResponse({ ok: true, resources: results.map(toPublicResource) }, 200, origin, env);
}

async function handleCreateResource(request: Request, env: Env, origin: string | null) {
  const gate = await requireLabMemberOrAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);

  const category = String(body.category || '').trim().slice(0, 80);
  const title = String(body.title || '').trim().slice(0, 120);
  const url = String(body.url || '').trim().slice(0, 400);
  const internal = body.internal === true || body.internal === 1 || url.startsWith('/');
  if (!category || !title || !url) {
    return jsonResponse({ ok: false, error: '分类、标题与链接均为必填项。' }, 400, origin, env);
  }
  if (!internal && !/^https?:\/\//i.test(url)) {
    return jsonResponse({ ok: false, error: '外部链接请以 http:// 或 https:// 开头。' }, 400, origin, env);
  }

  const id = `res-${randomShortId()}`;
  const categoryEn = String(body.category_en || '').trim().slice(0, 80);
  const titleEn = String(body.title_en || '').trim().slice(0, 120);
  const desc = String(body.desc || '').trim().slice(0, 300);
  const descEn = String(body.desc_en || '').trim().slice(0, 300);
  const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 100;
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO resources (id, category, category_en, title, title_en, desc, desc_en, url, internal, sort_order, created_by, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`,
  )
    .bind(id, category, categoryEn, title, titleEn, desc, descEn, url, internal ? 1 : 0, sortOrder, gate.actor, nowIso)
    .run();
  const row = await env.DB.prepare('SELECT * FROM resources WHERE id = ?1').bind(id).first<ResourceRow>();
  return jsonResponse({ ok: true, resource: row ? toPublicResource(row) : undefined, message: '资源链接已新增。' }, 201, origin, env);
}

async function handleUpdateResource(request: Request, env: Env, origin: string | null, id: string) {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '仅管理员可修改资源。' }, 401, origin, env);
  }
  const existing = await env.DB.prepare('SELECT * FROM resources WHERE id = ?1').bind(id).first<ResourceRow>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该资源。' }, 404, origin, env);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const category = body.category !== undefined ? String(body.category).trim().slice(0, 80) : existing.category;
  const title = body.title !== undefined ? String(body.title).trim().slice(0, 120) : existing.title;
  const url = body.url !== undefined ? String(body.url).trim().slice(0, 400) : existing.url;
  const internal =
    body.internal !== undefined
      ? body.internal === true || body.internal === 1
        ? 1
        : 0
      : existing.internal;
  if (!category || !title || !url) {
    return jsonResponse({ ok: false, error: '分类、标题与链接不能为空。' }, 400, origin, env);
  }
  if (!internal && !/^https?:\/\//i.test(url)) {
    return jsonResponse({ ok: false, error: '外部链接请以 http:// 或 https:// 开头。' }, 400, origin, env);
  }
  const categoryEn = body.category_en !== undefined ? String(body.category_en).trim().slice(0, 80) : existing.category_en;
  const titleEn = body.title_en !== undefined ? String(body.title_en).trim().slice(0, 120) : existing.title_en;
  const desc = body.desc !== undefined ? String(body.desc).trim().slice(0, 300) : existing.desc;
  const descEn = body.desc_en !== undefined ? String(body.desc_en).trim().slice(0, 300) : existing.desc_en;
  const sortOrder = body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))
    ? Number(body.sortOrder)
    : existing.sort_order;

  await env.DB.prepare(
    `UPDATE resources SET category=?1, category_en=?2, title=?3, title_en=?4, desc=?5, desc_en=?6, url=?7, internal=?8, sort_order=?9 WHERE id=?10`,
  )
    .bind(category, categoryEn, title, titleEn, desc, descEn, url, internal, sortOrder, id)
    .run();
  const row = await env.DB.prepare('SELECT * FROM resources WHERE id = ?1').bind(id).first<ResourceRow>();
  return jsonResponse({ ok: true, resource: row ? toPublicResource(row) : undefined, message: '资源链接已更新。' }, 200, origin, env);
}

async function handleDeleteResource(request: Request, env: Env, origin: string | null, id: string) {
  if (!(await isAdminAuthorized(request, env))) {
    return jsonResponse({ ok: false, error: '仅管理员可删除资源。' }, 401, origin, env);
  }
  await env.DB.prepare('DELETE FROM resources WHERE id = ?1').bind(id).run();
  return jsonResponse({ ok: true, message: '已删除该资源。' }, 200, origin, env);
}

/* ==================== Router ==================== */

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method;

    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin, env) });
    }

    if (method === 'GET' && pathname === '/') {
      return jsonResponse({ ok: true, service: 'lab-submit', version: '2.0' }, 200, origin, env);
    }
    if (method === 'GET' && pathname === '/public/members') {
      return handlePublicMembers(env, origin);
    }

    // D1 Content routes (public read; lab member or admin create; admin-only edit/delete)
    if (method === 'GET' && pathname === '/public/schedules') {
      return handleListSchedules(env, origin);
    }
    if (method === 'POST' && pathname === '/schedules') {
      return handleCreateSchedule(request, env, origin);
    }
    const schMatch = pathname.match(/^\/schedules\/([^/]+)$/);
    if (schMatch && method === 'PATCH') {
      return handleUpdateSchedule(request, env, origin, decodeURIComponent(schMatch[1]));
    }
    if (schMatch && method === 'DELETE') {
      return handleDeleteSchedule(request, env, origin, decodeURIComponent(schMatch[1]));
    }

    if (method === 'GET' && pathname === '/public/publications') {
      return handleListPublications(env, origin);
    }
    if (method === 'POST' && pathname === '/publications') {
      return handleCreatePublication(request, env, origin);
    }
    const pubMatch = pathname.match(/^\/publications\/([^/]+)$/);
    if (pubMatch && method === 'PATCH') {
      return handleUpdatePublication(request, env, origin, decodeURIComponent(pubMatch[1]));
    }
    if (pubMatch && method === 'DELETE') {
      return handleDeletePublication(request, env, origin, decodeURIComponent(pubMatch[1]));
    }

    if (method === 'GET' && pathname === '/public/resources') {
      return handleListResources(env, origin);
    }
    if (method === 'POST' && pathname === '/resources') {
      return handleCreateResource(request, env, origin);
    }
    const resMatch = pathname.match(/^\/resources\/([^/]+)$/);
    if (resMatch && method === 'PATCH') {
      return handleUpdateResource(request, env, origin, decodeURIComponent(resMatch[1]));
    }
    if (resMatch && method === 'DELETE') {
      return handleDeleteResource(request, env, origin, decodeURIComponent(resMatch[1]));
    }

    // Auth routes
    if (method === 'POST' && pathname === '/auth/register') {
      return handleRegister(request, env, origin);
    }
    if (method === 'POST' && pathname === '/auth/login') {
      return handleLogin(request, env, origin);
    }
    if (method === 'POST' && pathname === '/auth/logout') {
      return handleLogout(request, env, origin);
    }
    if (method === 'GET' && pathname === '/auth/me') {
      const user = await getAuthenticatedUser(request, env);
      if (!user) return jsonResponse({ ok: false, error: '未登录或会话已过期。' }, 401, origin, env);
      return jsonResponse({ ok: true, user: toPublicUser(user) }, 200, origin, env);
    }

    // Admin routes
    if (method === 'POST' && pathname === '/admin/verify') {
      return handleAdminVerify(request, env, origin);
    }
    if (method === 'GET' && pathname === '/admin/users') {
      return handleAdminListUsers(request, env, origin);
    }
    if (method === 'POST' && pathname === '/admin/users') {
      return handleAdminCreateUser(request, env, origin);
    }
    const updateMatch = pathname.match(/^\/admin\/users\/([^/]+)$/);
    if (method === 'PATCH' && updateMatch) {
      return handleAdminUpdateUser(request, env, origin, decodeURIComponent(updateMatch[1]));
    }
    const approveMatch = pathname.match(/^\/admin\/users\/([^/]+)\/approve$/);
    if (method === 'POST' && approveMatch) {
      return handleAdminApprove(request, env, origin, decodeURIComponent(approveMatch[1]));
    }
    const rejectMatch = pathname.match(/^\/admin\/users\/([^/]+)\/reject$/);
    if (method === 'POST' && rejectMatch) {
      return handleAdminReject(request, env, origin, decodeURIComponent(rejectMatch[1]));
    }
    const emailMatch = pathname.match(/^\/admin\/users\/([^/]+)\/update-email$/);
    if (method === 'POST' && emailMatch) {
      return handleAdminUpdateEmail(request, env, origin, decodeURIComponent(emailMatch[1]));
    }
    const deleteMatch = pathname.match(/^\/admin\/users\/([^/]+)\/delete$/);
    if (method === 'POST' && deleteMatch) {
      return handleAdminDeleteUser(request, env, origin, decodeURIComponent(deleteMatch[1]));
    }

    // Report upload & legacy member apply
    if (method === 'POST' && pathname === '/member-apply') {
      return handleMemberApply(request, env, origin);
    }
    if (method === 'POST' && pathname === '/') {
      if (!env.GITHUB_TOKEN || !env.SUBMIT_PASSCODE) {
        return jsonResponse(
          { ok: false, error: '服务端尚未完成 Secret 配置。' },
          500,
          origin,
          env,
        );
      }
      return handleReportUpload(request, env, origin);
    }

    return jsonResponse({ ok: false, error: 'Not found' }, 404, origin, env);
  },
};
