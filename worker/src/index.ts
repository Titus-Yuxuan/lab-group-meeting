/**
 * Cloudflare Worker — 课题组组会平台后端（纯账号权限体系）
 * -----------------------------------------------------------------
 * 权限层级（严格基于 Cloudflare D1 `users` 表属性）：
 * 1. 游客（未登录）：仅可查看公开成员列表与科研成果列表；
 * 2. 非课题组成员（status='approved', is_lab_member=0）：可在线查看完整内容与修改个人资料，不可新增/下载/上传；
 * 3. 课题组成员（status='approved', is_lab_member=1）：可上传汇报、新增日程/成果/资源，并仅可编辑/删除自己创建的条目；
 * 4. 管理员（is_admin=1, is_super_admin=0）：可审/管普通成员、编辑/删除所有日程/成果/资源；不可动超管或其他管理员；
 * 5. 超级管理员（is_super_admin=1）：拥有全部权限，负责任命/取消普通管理员（禁止自我降级/自删）。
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
  is_super_admin: number;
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
  speaker_ids: string;
  type: string;
  status: string;
  report_slug: string;
  notes: string;
  notes_en: string;
  created_by: string;
  created_by_user_id: string;
  created_at: string;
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
  created_by_user_id: string;
  created_at: string;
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
  created_by_user_id: string;
  created_at: string;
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

const ROLE_RANK: Record<string, number> = {
  PI: 1,
  Postdoc: 2,
  PhD: 3,
  Master: 4,
  Undergrad: 5,
  Member: 6,
  Alumni: 7,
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
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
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
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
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
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERS },
    key,
    256,
  );
  return timingSafeEquals(toHex(new Uint8Array(bits)), parts[2]);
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

function isUserAdmin(u: UserRow | null): boolean {
  return Boolean(u && (u.is_admin === 1 || u.is_super_admin === 1));
}

function isUserSuperAdmin(u: UserRow | null): boolean {
  return Boolean(u && u.is_super_admin === 1);
}

function toPublicUser(u: UserRow) {
  return {
    id: u.id,
    student_id: u.student_id,
    email: u.email,
    name: u.name,
    name_en: u.name_en,
    role: u.role,
    is_admin: isUserAdmin(u),
    is_super_admin: isUserSuperAdmin(u),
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

function toAsciiSlug(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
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

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}

function encodeGitHubPath(p: string): string {
  return p.split('/').map(encodeURIComponent).join('/');
}

async function ghFetch(env: Env, path: string, init: RequestInit = {}): Promise<Response> {
  const url = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}${path}`;
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'lab-submit/3.0',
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

/* ==================== Auth Guards ==================== */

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

async function requireAdmin(
  request: Request,
  env: Env,
): Promise<{ ok: true; user: UserRow } | { ok: false; status: number; error: string }> {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return { ok: false, status: 401, error: '请先登录。' };
  if (!isUserAdmin(user)) return { ok: false, status: 403, error: '仅管理员可执行此操作。' };
  return { ok: true, user };
}

async function requireSuperAdmin(
  request: Request,
  env: Env,
): Promise<{ ok: true; user: UserRow } | { ok: false; status: number; error: string }> {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return { ok: false, status: 401, error: '请先登录。' };
  if (!isUserSuperAdmin(user)) return { ok: false, status: 403, error: '仅超级管理员可执行此操作。' };
  return { ok: true, user };
}

async function requireLabMemberOrAdmin(
  request: Request,
  env: Env,
): Promise<{ ok: true; user: UserRow } | { ok: false; status: number; error: string }> {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return { ok: false, status: 401, error: '请先登录课题组成员账号。' };
  if (user.is_lab_member === 0 && !isUserAdmin(user)) {
    return { ok: false, status: 403, error: '当前账号为非课题组成员，无此操作权限。' };
  }
  return { ok: true, user };
}

function canMutateOwnedItem(user: UserRow, ownerUserId: string): boolean {
  if (isUserAdmin(user)) return true;
  if (user.is_lab_member !== 0 && ownerUserId && ownerUserId === user.id) return true;
  return false;
}

/* ==================== Auth & Profile Routes ==================== */

async function handleRegister(request: Request, env: Env, origin: string | null) {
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
  if (!ROLE_META[role]) return jsonResponse({ ok: false, error: '请选择有效的成员身份。' }, 400, origin, env);
  if (String(payload.homepage || '').trim() && !homepage) {
    return jsonResponse({ ok: false, error: '个人主页请填写以 http:// 或 https:// 开头的链接。' }, 400, origin, env);
  }

  const dupStudent = await env.DB.prepare('SELECT id FROM users WHERE student_id = ?1').bind(studentId).first();
  if (dupStudent) return jsonResponse({ ok: false, field: 'student_id', error: '该学号已注册' }, 409, origin, env);
  const dupEmail = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first();
  if (dupEmail) return jsonResponse({ ok: false, field: 'email', error: '该邮箱已注册' }, 409, origin, env);

  const id = `u-${randomShortId()}${randomShortId()}`;
  const passwordHash = await hashPassword(password);
  const nowIso = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO users (
        id, student_id, email, name, name_en, role, is_admin, is_super_admin, is_lab_member,
        year, focus, homepage, bio, password_hash, status, member_id, created_at, reviewed_at, review_note
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, 0, ?7, ?8, ?9, ?10, ?11, ?12, 'pending', '', ?13, '', '')`,
    )
      .bind(id, studentId, email, name, nameEn, role, isLabMember, year, focus, homepage, bio, passwordHash, nowIso)
      .run();
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg.includes('student_id')) return jsonResponse({ ok: false, field: 'student_id', error: '该学号已注册' }, 409, origin, env);
    if (msg.includes('email')) return jsonResponse({ ok: false, field: 'email', error: '该邮箱已注册' }, 409, origin, env);
    return jsonResponse({ ok: false, error: '注册提交失败，请稍后重试。' }, 500, origin, env);
  }

  return jsonResponse(
    { ok: true, userId: id, message: '注册申请已提交！管理员审核通过后即可使用该邮箱正式登录。' },
    201,
    origin,
    env,
  );
}

async function handleLogin(request: Request, env: Env, origin: string | null) {
  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);
  }

  const email = String(payload.email || '').trim().toLowerCase();
  const password = String(payload.password || '');
  if (!email || !password) return jsonResponse({ ok: false, error: '请输入邮箱和密码。' }, 400, origin, env);

  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first<UserRow>();
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return jsonResponse({ ok: false, error: '邮箱或密码不正确。' }, 401, origin, env);
  }
  if (user.status === 'pending') {
    return jsonResponse({ ok: false, status: 'pending', error: '您的注册申请正在等待管理员审核，通过后即可正式登录。' }, 403, origin, env);
  }
  if (user.status === 'rejected') {
    return jsonResponse(
      { ok: false, status: 'rejected', error: user.review_note ? `您的注册申请未通过：${user.review_note}` : '您的注册申请未通过审核，如需协助请联系管理员。' },
      403,
      origin,
      env,
    );
  }
  if (user.status === 'disabled') {
    return jsonResponse({ ok: false, status: 'disabled', error: '该账号已被停用，请联系管理员。' }, 403, origin, env);
  }

  const rawToken = randomToken();
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400 * 1000);
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(tokenHash, user.id, expires.toISOString(), now.toISOString())
    .run();

  return jsonResponse({ ok: true, token: rawToken, expiresAt: expires.toISOString(), user: toPublicUser(user) }, 200, origin, env);
}

async function handleLogout(request: Request, env: Env, origin: string | null) {
  const auth = request.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ')) {
    const tokenHash = await sha256Hex(auth.slice(7).trim());
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(tokenHash).run();
  }
  return jsonResponse({ ok: true }, 200, origin, env);
}

async function handleUpdateOwnProfile(request: Request, env: Env, origin: string | null) {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ ok: false, error: '请先登录。' }, 401, origin, env);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);

  const nameEn = body.name_en !== undefined ? String(body.name_en).trim().slice(0, 60) : user.name_en;
  const focus = body.focus !== undefined ? splitList(String(body.focus)).join('，') : user.focus;
  const homepageRaw = body.homepage !== undefined ? String(body.homepage).trim() : user.homepage;
  const homepage = homepageRaw ? safeHttpUrl(homepageRaw) : '';
  const bio = body.bio !== undefined ? String(body.bio).trim().slice(0, 400) : user.bio;
  const newPassword = body.new_password !== undefined ? String(body.new_password) : '';
  const currentPassword = body.current_password !== undefined ? String(body.current_password) : '';

  if (homepageRaw && !homepage) {
    return jsonResponse({ ok: false, error: '个人主页请填写以 http:// 或 https:// 开头的链接。' }, 400, origin, env);
  }

  let passwordHash = user.password_hash;
  if (newPassword) {
    if (newPassword.length < 6) return jsonResponse({ ok: false, error: '新密码至少需要 6 位字符。' }, 400, origin, env);
    if (!currentPassword || !(await verifyPassword(currentPassword, user.password_hash))) {
      return jsonResponse({ ok: false, error: '当前密码不正确，无法修改密码。' }, 400, origin, env);
    }
    passwordHash = await hashPassword(newPassword);
  }

  await env.DB.prepare(
    'UPDATE users SET name_en=?1, focus=?2, homepage=?3, bio=?4, password_hash=?5 WHERE id=?6',
  )
    .bind(nameEn, focus, homepage, bio, passwordHash, user.id)
    .run();

  const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(user.id).first<UserRow>();
  return jsonResponse({ ok: true, user: updated ? toPublicUser(updated) : undefined, message: '个人资料已更新。' }, 200, origin, env);
}

/* ==================== Public Members ==================== */

async function handlePublicMembers(env: Env, origin: string | null) {
  const { results } = await env.DB.prepare(
    `SELECT id, member_id, name, name_en, role, year, focus, homepage, bio
     FROM users
     WHERE status = 'approved' AND is_lab_member != 0`,
  ).all<Pick<UserRow, 'id' | 'member_id' | 'name' | 'name_en' | 'role' | 'year' | 'focus' | 'homepage' | 'bio'>>();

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
    const ra = ROLE_RANK[a.role] ?? 6;
    const rb = ROLE_RANK[b.role] ?? 6;
    if (ra !== rb) return ra - rb;
    if (a.year && b.year && a.year !== b.year) return a.year.localeCompare(b.year);
    return a.name.localeCompare(b.name, 'zh');
  });

  return jsonResponse({ ok: true, members }, 200, origin, env);
}

/* ==================== Admin User Management ==================== */

function canAdminTouchTarget(actor: UserRow, target: UserRow): boolean {
  if (isUserSuperAdmin(actor)) return true;
  // Regular admin cannot edit/delete/reject super admin or other admins
  return !isUserAdmin(target);
}

async function handleAdminListUsers(request: Request, env: Env, origin: string | null) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  const { results } = await env.DB.prepare(
    `SELECT * FROM users ORDER BY
      CASE status WHEN 'pending' THEN 1 WHEN 'approved' THEN 2 WHEN 'rejected' THEN 3 ELSE 4 END,
      is_super_admin DESC, is_admin DESC, created_at DESC`,
  ).all<UserRow>();
  return jsonResponse({ ok: true, users: results.map(toPublicUser) }, 200, origin, env);
}

async function handleAdminCreateUser(request: Request, env: Env, origin: string | null) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);

  const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!payload) return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);

  const name = String(payload.name || '').trim().slice(0, 40);
  const studentId = String(payload.student_id || '').trim().slice(0, 40);
  const email = String(payload.email || '').trim().toLowerCase().slice(0, 120);
  const password = String(payload.password || '');
  const nameEn = String(payload.name_en || '').trim().slice(0, 60);
  const role = String(payload.role || 'Master').trim();
  const status = String(payload.status || 'approved').trim();
  const isLabMember = payload.is_lab_member === false || payload.is_lab_member === 0 ? 0 : 1;
  const wantAdmin = payload.is_admin === true || payload.is_admin === 1;
  if (wantAdmin && !isUserSuperAdmin(gate.user)) {
    return jsonResponse({ ok: false, error: '仅超级管理员可任命管理员。' }, 403, origin, env);
  }
  const isAdmin = wantAdmin ? 1 : 0;
  const yearRaw = String(payload.year || '').trim();
  const year = /^\d{4}$/.test(yearRaw) ? yearRaw : '';
  const focus = splitList(String(payload.focus || '')).join('，');
  const homepage = safeHttpUrl(String(payload.homepage || ''));
  const bio = String(payload.bio || '').trim().slice(0, 400);

  if (!name) return jsonResponse({ ok: false, error: '请填写姓名。' }, 400, origin, env);
  if (!studentId) return jsonResponse({ ok: false, error: '请填写学号。' }, 400, origin, env);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonResponse({ ok: false, error: '请填写有效的邮箱地址。' }, 400, origin, env);
  if (password.length < 6) return jsonResponse({ ok: false, error: '初始密码至少需要 6 位字符。' }, 400, origin, env);
  if (!ROLE_META[role]) return jsonResponse({ ok: false, error: '请选择有效的成员身份。' }, 400, origin, env);
  if (!['pending', 'approved', 'rejected', 'disabled'].includes(status)) return jsonResponse({ ok: false, error: '无效的账号状态。' }, 400, origin, env);
  if (String(payload.homepage || '').trim() && !homepage) return jsonResponse({ ok: false, error: '个人主页请填写以 http:// 或 https:// 开头的链接。' }, 400, origin, env);

  const dupStudent = await env.DB.prepare('SELECT id FROM users WHERE student_id = ?1').bind(studentId).first();
  if (dupStudent) return jsonResponse({ ok: false, field: 'student_id', error: '该学号已注册' }, 409, origin, env);
  const dupEmail = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first();
  if (dupEmail) return jsonResponse({ ok: false, field: 'email', error: '该邮箱已注册' }, 409, origin, env);

  const id = `u-${randomShortId()}${randomShortId()}`;
  const passwordHash = await hashPassword(password);
  const nowIso = new Date().toISOString();
  const memberId = status === 'approved' && isLabMember === 1 ? toAsciiSlug(nameEn) || `m-${randomShortId()}` : '';

  await env.DB.prepare(
    `INSERT INTO users (
      id, student_id, email, name, name_en, role, is_admin, is_super_admin, is_lab_member,
      year, focus, homepage, bio, password_hash, status, member_id, created_at, reviewed_at, review_note
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, '')`,
  )
    .bind(
      id, studentId, email, name, nameEn, role, isAdmin, isLabMember,
      year, focus, homepage, bio, passwordHash, status, memberId, nowIso,
      status === 'pending' ? '' : nowIso,
    )
    .run();

  const created = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(id).first<UserRow>();
  return jsonResponse(
    { ok: true, user: created ? toPublicUser(created) : undefined, message: '已新增用户，成员列表已实时生效。' },
    201,
    origin,
    env,
  );
}

async function handleAdminUpdateUser(request: Request, env: Env, origin: string | null, userId: string) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);

  const existing = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(userId).first<UserRow>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该用户。' }, 404, origin, env);

  if (!canAdminTouchTarget(gate.user, existing)) {
    return jsonResponse({ ok: false, error: '普通管理员无权修改超级管理员或其他管理员。' }, 403, origin, env);
  }

  const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!payload) return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);

  const name = payload.name !== undefined ? String(payload.name).trim().slice(0, 40) : existing.name;
  const studentId = payload.student_id !== undefined ? String(payload.student_id).trim().slice(0, 40) : existing.student_id;
  const email = payload.email !== undefined ? String(payload.email).trim().toLowerCase().slice(0, 120) : existing.email;
  const nameEn = payload.name_en !== undefined ? String(payload.name_en).trim().slice(0, 60) : existing.name_en;
  const role = payload.role !== undefined ? String(payload.role).trim() : existing.role;
  const status = payload.status !== undefined ? String(payload.status).trim() : existing.status;
  const isLabMember =
    payload.is_lab_member !== undefined
      ? payload.is_lab_member === false || payload.is_lab_member === 0 ? 0 : 1
      : existing.is_lab_member;
  const yearRaw = payload.year !== undefined ? String(payload.year).trim() : existing.year;
  const year = yearRaw === '' || /^\d{4}$/.test(yearRaw) ? yearRaw : existing.year;
  const focus = payload.focus !== undefined ? splitList(String(payload.focus)).join('，') : existing.focus;
  const homepageRaw = payload.homepage !== undefined ? String(payload.homepage).trim() : existing.homepage;
  const homepage = homepageRaw ? safeHttpUrl(homepageRaw) : '';
  const bio = payload.bio !== undefined ? String(payload.bio).trim().slice(0, 400) : existing.bio;
  const newPassword = payload.password !== undefined ? String(payload.password) : '';

  let nextIsAdmin = existing.is_admin;
  if (payload.is_admin !== undefined) {
    const wantAdmin = payload.is_admin === true || payload.is_admin === 1 ? 1 : 0;
    if (wantAdmin !== existing.is_admin) {
      if (!isUserSuperAdmin(gate.user)) {
        return jsonResponse({ ok: false, error: '仅超级管理员可任命或取消管理员。' }, 403, origin, env);
      }
      if (existing.id === gate.user.id || existing.is_super_admin === 1) {
        return jsonResponse({ ok: false, error: '不能取消超级管理员自身权限。' }, 400, origin, env);
      }
      nextIsAdmin = wantAdmin;
    }
  }

  if (existing.id === gate.user.id && status !== 'approved') {
    return jsonResponse({ ok: false, error: '不能停用或驳回当前登录的管理员账号。' }, 400, origin, env);
  }
  if (!name || !studentId) return jsonResponse({ ok: false, error: '姓名与学号不能为空。' }, 400, origin, env);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonResponse({ ok: false, error: '邮箱格式不正确。' }, 400, origin, env);
  if (!ROLE_META[role]) return jsonResponse({ ok: false, error: '请选择有效的成员身份。' }, 400, origin, env);
  if (!['pending', 'approved', 'rejected', 'disabled'].includes(status)) return jsonResponse({ ok: false, error: '无效的账号状态。' }, 400, origin, env);
  if (homepageRaw && !homepage) return jsonResponse({ ok: false, error: '个人主页请填写以 http:// 或 https:// 开头的链接。' }, 400, origin, env);
  if (newPassword && newPassword.length < 6) return jsonResponse({ ok: false, error: '新密码至少需要 6 位字符。' }, 400, origin, env);

  const dupStudent = await env.DB.prepare('SELECT id FROM users WHERE student_id = ?1 AND id != ?2').bind(studentId, userId).first();
  if (dupStudent) return jsonResponse({ ok: false, field: 'student_id', error: '该学号已注册' }, 409, origin, env);
  const dupEmail = await env.DB.prepare('SELECT id FROM users WHERE email = ?1 AND id != ?2').bind(email, userId).first();
  if (dupEmail) return jsonResponse({ ok: false, field: 'email', error: '该邮箱已注册' }, 409, origin, env);

  const memberId =
    status === 'approved' && isLabMember === 1
      ? existing.member_id || toAsciiSlug(nameEn) || `m-${randomShortId()}`
      : '';
  const passwordHash = newPassword ? await hashPassword(newPassword) : existing.password_hash;
  const reviewedAt = status !== existing.status && status !== 'pending' ? new Date().toISOString() : existing.reviewed_at;

  await env.DB.prepare(
    `UPDATE users SET
      student_id=?1, email=?2, name=?3, name_en=?4, role=?5, is_admin=?6,
      is_lab_member=?7, year=?8, focus=?9, homepage=?10, bio=?11,
      password_hash=?12, status=?13, member_id=?14, reviewed_at=?15
     WHERE id=?16`,
  )
    .bind(studentId, email, name, nameEn, role, nextIsAdmin, isLabMember, year, focus, homepage, bio, passwordHash, status, memberId, reviewedAt, userId)
    .run();

  if (status !== 'approved') {
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run();
  }
  const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(userId).first<UserRow>();
  return jsonResponse({ ok: true, user: updated ? toPublicUser(updated) : undefined, message: '用户信息已更新。' }, 200, origin, env);
}

async function handleAdminToggleAdmin(request: Request, env: Env, origin: string | null, userId: string) {
  const gate = await requireSuperAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);

  const target = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(userId).first<UserRow>();
  if (!target) return jsonResponse({ ok: false, error: '未找到该用户。' }, 404, origin, env);
  if (target.id === gate.user.id || target.is_super_admin === 1) {
    return jsonResponse({ ok: false, error: '不能修改超级管理员自身权限。' }, 400, origin, env);
  }
  if (target.status !== 'approved') {
    return jsonResponse({ ok: false, error: '仅已通过审核的账号可任命为管理员。' }, 400, origin, env);
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const nextVal = body.is_admin === true || body.is_admin === 1 ? 1 : 0;
  await env.DB.prepare('UPDATE users SET is_admin = ?1 WHERE id = ?2').bind(nextVal, userId).run();

  const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(userId).first<UserRow>();
  return jsonResponse(
    {
      ok: true,
      user: updated ? toPublicUser(updated) : undefined,
      message: nextVal ? `已将「${target.name}」设为管理员。` : `已取消「${target.name}」的管理员权限。`,
    },
    200,
    origin,
    env,
  );
}

async function handleAdminApprove(request: Request, env: Env, origin: string | null, userId: string) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);

  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(userId).first<UserRow>();
  if (!user) return jsonResponse({ ok: false, error: '未找到该用户。' }, 404, origin, env);

  const shouldShowCard = user.is_lab_member !== 0;
  const memberId = shouldShowCard ? (user.member_id || toAsciiSlug(user.name_en) || `m-${randomShortId()}`) : '';
  const nowIso = new Date().toISOString();

  await env.DB.prepare(`UPDATE users SET status='approved', member_id=?1, reviewed_at=?2, review_note='' WHERE id=?3`)
    .bind(memberId, nowIso, userId)
    .run();

  return jsonResponse(
    {
      ok: true,
      memberId,
      message: shouldShowCard ? '已通过审核，该成员卡片已实时显示在「课题组成员」页面！' : '已通过审核（非课题组成员，不展示成员卡片）。',
    },
    200,
    origin,
    env,
  );
}

async function handleAdminReject(request: Request, env: Env, origin: string | null, userId: string) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);

  const target = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(userId).first<UserRow>();
  if (!target) return jsonResponse({ ok: false, error: '未找到该用户。' }, 404, origin, env);
  if (!canAdminTouchTarget(gate.user, target)) {
    return jsonResponse({ ok: false, error: '普通管理员无权操作管理员账号。' }, 403, origin, env);
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const note = String(body.note || '').trim().slice(0, 200);
  const nowIso = new Date().toISOString();

  await env.DB.prepare(`UPDATE users SET status='rejected', member_id='', reviewed_at=?1, review_note=?2 WHERE id=?3`)
    .bind(nowIso, note, userId)
    .run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run();
  return jsonResponse({ ok: true, message: '已驳回该申请。' }, 200, origin, env);
}

async function handleAdminDeleteUser(request: Request, env: Env, origin: string | null, userId: string) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);

  const target = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(userId).first<UserRow>();
  if (!target) return jsonResponse({ ok: false, error: '未找到该用户。' }, 404, origin, env);
  if (target.id === gate.user.id || target.is_super_admin === 1) {
    return jsonResponse({ ok: false, error: '不能删除当前账号或超级管理员账号。' }, 400, origin, env);
  }
  if (!canAdminTouchTarget(gate.user, target)) {
    return jsonResponse({ ok: false, error: '普通管理员无权删除其他管理员。' }, 403, origin, env);
  }

  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId).run();
  await env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(userId).run();
  return jsonResponse({ ok: true, message: '已删除该账号，成员页已实时移除。' }, 200, origin, env);
}

/* ==================== D1 Content CRUD (Ownership + Admin) ==================== */

function computeScheduleStatus(date: string, time?: string): 'upcoming' | 'completed' {
  // Always evaluate against Beijing Time (UTC+8)
  const cst = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const today = `${cst.getUTCFullYear()}-${String(cst.getUTCMonth() + 1).padStart(2, '0')}-${String(cst.getUTCDate()).padStart(2, '0')}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'upcoming';
  if (date < today) return 'completed';
  if (date > today) return 'upcoming';
  const range = String(time || '').match(/(\d{1,2})[:：](\d{2})\s*[-–—~～至到]\s*(\d{1,2})[:：](\d{2})/);
  if (range) {
    const endH = Number(range[3]);
    const endM = Number(range[4]);
    if (Number.isFinite(endH) && Number.isFinite(endM) && endH <= 24 && endM < 60) {
      const nowMin = cst.getUTCHours() * 60 + cst.getUTCMinutes();
      return nowMin >= endH * 60 + endM ? 'completed' : 'upcoming';
    }
  }
  return 'upcoming';
}

function toPublicSchedule(r: ScheduleRow) {
  const sp = splitList(r.speakers, 10);
  const spEn = splitList(r.speakers_en, 10);
  const spIds = splitList(r.speaker_ids || '', 20);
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
    speakerIds: spIds,
    type: r.type || 'progress',
    status: computeScheduleStatus(r.date, r.time),
    reportSlug: r.report_slug || '',
    notes: r.notes || '',
    notes_en: r.notes_en || r.notes || '',
    createdBy: r.created_by || '',
    createdByUserId: r.created_by_user_id || '',
  };
}

async function handleListSchedules(env: Env, origin: string | null) {
  const { results } = await env.DB.prepare('SELECT * FROM schedules ORDER BY date DESC, created_at DESC').all<ScheduleRow>();
  return jsonResponse({ ok: true, schedules: results.map(toPublicSchedule) }, 200, origin, env);
}

async function handleCreateSchedule(request: Request, env: Env, origin: string | null) {
  const gate = await requireLabMemberOrAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);

  const date = String(body.date || '').trim();
  const title = String(body.title || '').trim().slice(0, 120);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonResponse({ ok: false, error: '日期格式应为 YYYY-MM-DD。' }, 400, origin, env);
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
  const speakerIds = Array.isArray(body.speakerIds ?? body.speaker_ids)
    ? ((body.speakerIds ?? body.speaker_ids) as unknown[]).map((s) => String(s).trim()).filter(Boolean).slice(0, 20).join('，')
    : splitList(String(body.speakerIds ?? body.speaker_ids ?? ''), 20).join('，');
  const type = ['paper', 'progress', 'demo', 'guest'].includes(String(body.type || '')) ? String(body.type) : 'progress';
  const status = computeScheduleStatus(date, time);
  const reportSlug = String(body.reportSlug || body.report_slug || '').trim().slice(0, 80);
  const notes = String(body.notes || '').trim().slice(0, 500);
  const notesEn = String(body.notes_en || '').trim().slice(0, 500);
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO schedules (id, date, time, location, location_en, title, title_en, speakers, speakers_en, speaker_ids, type, status, report_slug, notes, notes_en, created_by, created_by_user_id, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)`,
  )
    .bind(id, date, time, location, locationEn, title, titleEn, speakers, speakersEn, speakerIds, type, status, reportSlug, notes, notesEn, gate.user.name, gate.user.id, nowIso)
    .run();

  const row = await env.DB.prepare('SELECT * FROM schedules WHERE id = ?1').bind(id).first<ScheduleRow>();
  return jsonResponse({ ok: true, schedule: row ? toPublicSchedule(row) : undefined, message: '日程已新增。' }, 201, origin, env);
}

async function handleUpdateSchedule(request: Request, env: Env, origin: string | null, id: string) {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ ok: false, error: '请先登录。' }, 401, origin, env);
  const existing = await env.DB.prepare('SELECT * FROM schedules WHERE id = ?1').bind(id).first<ScheduleRow>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该日程。' }, 404, origin, env);
  if (!canMutateOwnedItem(user, existing.created_by_user_id)) {
    return jsonResponse({ ok: false, error: '仅创建者本人或管理员可修改该日程。' }, 403, origin, env);
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const date = body.date !== undefined ? String(body.date).trim() : existing.date;
  const title = body.title !== undefined ? String(body.title).trim().slice(0, 120) : existing.title;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) return jsonResponse({ ok: false, error: '日期或主题格式不正确。' }, 400, origin, env);

  const time = body.time !== undefined ? String(body.time).trim().slice(0, 60) : existing.time;
  const location = body.location !== undefined ? String(body.location).trim().slice(0, 120) : existing.location;
  const locationEn = body.location_en !== undefined ? String(body.location_en).trim().slice(0, 120) : existing.location_en;
  const titleEn = body.title_en !== undefined ? String(body.title_en).trim().slice(0, 160) : existing.title_en;
  const speakers = body.speakers !== undefined
    ? Array.isArray(body.speakers) ? body.speakers.map((s) => String(s).trim()).filter(Boolean).join('，') : splitList(String(body.speakers), 10).join('，')
    : existing.speakers;
  const speakersEn = body.speakers_en !== undefined
    ? Array.isArray(body.speakers_en) ? body.speakers_en.map((s) => String(s).trim()).filter(Boolean).join('，') : splitList(String(body.speakers_en), 10).join('，')
    : existing.speakers_en;
  const speakerIds = (body.speakerIds !== undefined || body.speaker_ids !== undefined)
    ? Array.isArray(body.speakerIds ?? body.speaker_ids)
      ? ((body.speakerIds ?? body.speaker_ids) as unknown[]).map((s) => String(s).trim()).filter(Boolean).slice(0, 20).join('，')
      : splitList(String(body.speakerIds ?? body.speaker_ids ?? ''), 20).join('，')
    : (existing.speaker_ids || '');
  const type = body.type !== undefined && ['paper', 'progress', 'demo', 'guest'].includes(String(body.type)) ? String(body.type) : existing.type;
  const status = computeScheduleStatus(date, time);
  const reportSlug = body.reportSlug !== undefined || body.report_slug !== undefined ? String(body.reportSlug ?? body.report_slug ?? '').trim().slice(0, 80) : existing.report_slug;
  const notes = body.notes !== undefined ? String(body.notes).trim().slice(0, 500) : existing.notes;
  const notesEn = body.notes_en !== undefined ? String(body.notes_en).trim().slice(0, 500) : existing.notes_en;

  await env.DB.prepare(
    `UPDATE schedules SET date=?1, time=?2, location=?3, location_en=?4, title=?5, title_en=?6, speakers=?7, speakers_en=?8, speaker_ids=?9, type=?10, status=?11, report_slug=?12, notes=?13, notes_en=?14 WHERE id=?15`,
  )
    .bind(date, time, location, locationEn, title, titleEn, speakers, speakersEn, speakerIds, type, status, reportSlug, notes, notesEn, id)
    .run();
  const row = await env.DB.prepare('SELECT * FROM schedules WHERE id = ?1').bind(id).first<ScheduleRow>();
  return jsonResponse({ ok: true, schedule: row ? toPublicSchedule(row) : undefined, message: '日程已更新。' }, 200, origin, env);
}

async function handleDeleteSchedule(request: Request, env: Env, origin: string | null, id: string) {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ ok: false, error: '请先登录。' }, 401, origin, env);
  const existing = await env.DB.prepare('SELECT id, created_by_user_id FROM schedules WHERE id = ?1').bind(id).first<{ id: string; created_by_user_id: string }>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该日程。' }, 404, origin, env);
  if (!canMutateOwnedItem(user, existing.created_by_user_id)) {
    return jsonResponse({ ok: false, error: '仅创建者本人或管理员可删除该日程。' }, 403, origin, env);
  }
  await env.DB.prepare('DELETE FROM schedules WHERE id = ?1').bind(id).run();
  return jsonResponse({ ok: true, message: '已删除该日程。' }, 200, origin, env);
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
    createdByUserId: p.created_by_user_id || '',
  };
}

async function handleListPublications(env: Env, origin: string | null) {
  const { results } = await env.DB.prepare('SELECT * FROM publications ORDER BY year DESC, created_at DESC').all<PublicationRow>();
  return jsonResponse({ ok: true, publications: results.map(toPublicPublication) }, 200, origin, env);
}

async function handleCreatePublication(request: Request, env: Env, origin: string | null) {
  const gate = await requireLabMemberOrAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonResponse({ ok: false, error: '请求格式错误。' }, 400, origin, env);

  const title = String(body.title || '').trim().slice(0, 300);
  const year = Number(body.year) || new Date().getFullYear();
  if (!title || year < 1900 || year > 2100) return jsonResponse({ ok: false, error: '标题或年份无效。' }, 400, origin, env);

  const id = `pub-${year}-${randomShortId().slice(0, 6)}`;
  const type = ['conference', 'journal', 'preprint'].includes(String(body.type || '')) ? String(body.type) : 'conference';
  const authors = String(body.authors || '').trim().slice(0, 500);
  const venue = String(body.venue || '').trim().slice(0, 240);
  const tags = Array.isArray(body.tags) ? body.tags.map((t) => String(t).trim()).filter(Boolean).join('，') : splitList(String(body.tags || ''), 8).join('，');
  const pdf = safeHttpUrl(String(body.pdf || ''));
  const code = safeHttpUrl(String(body.code || ''));
  const doi = String(body.doi || '').trim().slice(0, 120);
  const bibtex = String(body.bibtex || '').trim().slice(0, 2000);
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO publications (id, year, type, title, authors, venue, tags, pdf, code, doi, bibtex, created_by, created_by_user_id, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`,
  )
    .bind(id, year, type, title, authors, venue, tags, pdf, code, doi, bibtex, gate.user.name, gate.user.id, nowIso)
    .run();

  const row = await env.DB.prepare('SELECT * FROM publications WHERE id = ?1').bind(id).first<PublicationRow>();
  return jsonResponse({ ok: true, publication: row ? toPublicPublication(row) : undefined, message: '科研成果已新增。' }, 201, origin, env);
}

async function handleUpdatePublication(request: Request, env: Env, origin: string | null, id: string) {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ ok: false, error: '请先登录。' }, 401, origin, env);
  const existing = await env.DB.prepare('SELECT * FROM publications WHERE id = ?1').bind(id).first<PublicationRow>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该成果。' }, 404, origin, env);
  if (!canMutateOwnedItem(user, existing.created_by_user_id)) {
    return jsonResponse({ ok: false, error: '仅创建者本人或管理员可修改该成果。' }, 403, origin, env);
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const title = body.title !== undefined ? String(body.title).trim().slice(0, 300) : existing.title;
  const year = body.year !== undefined ? Number(body.year) : existing.year;
  if (!title || year < 1900 || year > 2100) return jsonResponse({ ok: false, error: '标题或年份无效。' }, 400, origin, env);

  const type = body.type !== undefined && ['conference', 'journal', 'preprint'].includes(String(body.type)) ? String(body.type) : existing.type;
  const authors = body.authors !== undefined ? String(body.authors).trim().slice(0, 500) : existing.authors;
  const venue = body.venue !== undefined ? String(body.venue).trim().slice(0, 240) : existing.venue;
  const tags = body.tags !== undefined
    ? Array.isArray(body.tags) ? body.tags.map((t) => String(t).trim()).filter(Boolean).join('，') : splitList(String(body.tags), 8).join('，')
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
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ ok: false, error: '请先登录。' }, 401, origin, env);
  const existing = await env.DB.prepare('SELECT id, created_by_user_id FROM publications WHERE id = ?1').bind(id).first<{ id: string; created_by_user_id: string }>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该成果。' }, 404, origin, env);
  if (!canMutateOwnedItem(user, existing.created_by_user_id)) {
    return jsonResponse({ ok: false, error: '仅创建者本人或管理员可删除该成果。' }, 403, origin, env);
  }
  await env.DB.prepare('DELETE FROM publications WHERE id = ?1').bind(id).run();
  return jsonResponse({ ok: true, message: '已删除该成果。' }, 200, origin, env);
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
    createdByUserId: r.created_by_user_id || '',
  };
}

async function handleListResources(env: Env, origin: string | null) {
  const { results } = await env.DB.prepare('SELECT * FROM resources ORDER BY sort_order ASC, created_at ASC').all<ResourceRow>();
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
  if (!category || !title || !url) return jsonResponse({ ok: false, error: '分类、标题与链接均为必填项。' }, 400, origin, env);
  if (!internal && !/^https?:\/\//i.test(url)) return jsonResponse({ ok: false, error: '外部链接请以 http:// 或 https:// 开头。' }, 400, origin, env);

  const id = `res-${randomShortId()}`;
  const categoryEn = String(body.category_en || '').trim().slice(0, 80);
  const titleEn = String(body.title_en || '').trim().slice(0, 120);
  const desc = String(body.desc || '').trim().slice(0, 300);
  const descEn = String(body.desc_en || '').trim().slice(0, 300);
  const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 100;
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO resources (id, category, category_en, title, title_en, desc, desc_en, url, internal, sort_order, created_by, created_by_user_id, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)`,
  )
    .bind(id, category, categoryEn, title, titleEn, desc, descEn, url, internal ? 1 : 0, sortOrder, gate.user.name, gate.user.id, nowIso)
    .run();
  const row = await env.DB.prepare('SELECT * FROM resources WHERE id = ?1').bind(id).first<ResourceRow>();
  return jsonResponse({ ok: true, resource: row ? toPublicResource(row) : undefined, message: '资源链接已新增。' }, 201, origin, env);
}

async function handleUpdateResource(request: Request, env: Env, origin: string | null, id: string) {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ ok: false, error: '请先登录。' }, 401, origin, env);
  const existing = await env.DB.prepare('SELECT * FROM resources WHERE id = ?1').bind(id).first<ResourceRow>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该资源。' }, 404, origin, env);
  if (!canMutateOwnedItem(user, existing.created_by_user_id)) {
    return jsonResponse({ ok: false, error: '仅创建者本人或管理员可修改该资源。' }, 403, origin, env);
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const category = body.category !== undefined ? String(body.category).trim().slice(0, 80) : existing.category;
  const title = body.title !== undefined ? String(body.title).trim().slice(0, 120) : existing.title;
  const url = body.url !== undefined ? String(body.url).trim().slice(0, 400) : existing.url;
  const internal = body.internal !== undefined ? (body.internal === true || body.internal === 1 ? 1 : 0) : existing.internal;
  if (!category || !title || !url) return jsonResponse({ ok: false, error: '分类、标题与链接不能为空。' }, 400, origin, env);
  if (!internal && !/^https?:\/\//i.test(url)) return jsonResponse({ ok: false, error: '外部链接请以 http:// 或 https:// 开头。' }, 400, origin, env);

  const categoryEn = body.category_en !== undefined ? String(body.category_en).trim().slice(0, 80) : existing.category_en;
  const titleEn = body.title_en !== undefined ? String(body.title_en).trim().slice(0, 120) : existing.title_en;
  const desc = body.desc !== undefined ? String(body.desc).trim().slice(0, 300) : existing.desc;
  const descEn = body.desc_en !== undefined ? String(body.desc_en).trim().slice(0, 300) : existing.desc_en;
  const sortOrder = body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : existing.sort_order;

  await env.DB.prepare(
    `UPDATE resources SET category=?1, category_en=?2, title=?3, title_en=?4, desc=?5, desc_en=?6, url=?7, internal=?8, sort_order=?9 WHERE id=?10`,
  )
    .bind(category, categoryEn, title, titleEn, desc, descEn, url, internal, sortOrder, id)
    .run();
  const row = await env.DB.prepare('SELECT * FROM resources WHERE id = ?1').bind(id).first<ResourceRow>();
  return jsonResponse({ ok: true, resource: row ? toPublicResource(row) : undefined, message: '资源链接已更新。' }, 200, origin, env);
}

async function handleDeleteResource(request: Request, env: Env, origin: string | null, id: string) {
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ ok: false, error: '请先登录。' }, 401, origin, env);
  const existing = await env.DB.prepare('SELECT id, created_by_user_id FROM resources WHERE id = ?1').bind(id).first<{ id: string; created_by_user_id: string }>();
  if (!existing) return jsonResponse({ ok: false, error: '未找到该资源。' }, 404, origin, env);
  if (!canMutateOwnedItem(user, existing.created_by_user_id)) {
    return jsonResponse({ ok: false, error: '仅创建者本人或管理员可删除该资源。' }, 403, origin, env);
  }
  await env.DB.prepare('DELETE FROM resources WHERE id = ?1').bind(id).run();
  return jsonResponse({ ok: true, message: '已删除该资源。' }, 200, origin, env);
}

/* ==================== Report Upload (Authenticated Lab Members Only) ==================== */

async function handleReportUpload(request: Request, env: Env, origin: string | null) {
  const gate = await requireLabMemberOrAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  const authed = gate.user;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ ok: false, error: '无法解析表单数据，请使用 multipart/form-data。' }, 400, origin, env);
  }

  // Submission date and submitter are strictly locked server-side (ignore client-supplied values)
  const cstNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const date = `${cstNow.getUTCFullYear()}-${String(cstNow.getUTCMonth() + 1).padStart(2, '0')}-${String(cstNow.getUTCDate()).padStart(2, '0')}`;
  const speaker = authed.name.trim();
  const speakerId = authed.member_id || authed.id;
  const scheduleIdRaw = String(form.get('scheduleId') || '').trim();
  const rawTitle = String(form.get('title') || '').trim();
  const titleEn = String(form.get('title_en') || '').trim();
  const summary = String(form.get('summary') || '').trim();
  const tagsRaw = String(form.get('tags') || '').trim();
  const linksRaw = String(form.get('links') || '').trim();
  const requestId = String(form.get('requestId') || '').trim().slice(0, 80);

  let linkedSchedule: { id: string; date: string; title: string } | null = null;
  if (scheduleIdRaw) {
    const found = await env.DB.prepare('SELECT id, date, title FROM schedules WHERE id = ?1')
      .bind(scheduleIdRaw)
      .first<{ id: string; date: string; title: string }>();
    if (!found) {
      return jsonResponse({ ok: false, error: '所选组会不存在或已被删除，请刷新页面后重试。' }, 400, origin, env);
    }
    linkedSchedule = found;
  }

  // If linked to a schedule, title MUST equal the schedule title; otherwise title is required
  const title = linkedSchedule ? linkedSchedule.title.trim() : rawTitle;
  if (!speaker || !title) return jsonResponse({ ok: false, error: '提交人与标题为必填项。' }, 400, origin, env);

  const files = form.getAll('files').filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (files.length === 0) return jsonResponse({ ok: false, error: '请至少上传一个汇报文件。' }, 400, origin, env);

  // Idempotency guard: prevent duplicate submissions from double-clicks / retries
  let claimedRequest = false;
  if (requestId) {
    const nowIso = new Date().toISOString();
    const insertRes = await env.DB.prepare(
      `INSERT OR IGNORE INTO submission_requests (request_id, user_id, status, response_json, created_at)
       VALUES (?1, ?2, 'processing', '', ?3)`,
    )
      .bind(requestId, authed.id, nowIso)
      .run();

    if ((insertRes.meta?.changes ?? 0) > 0) {
      claimedRequest = true;
    } else {
      const existing = await env.DB.prepare(
        'SELECT user_id, status, response_json, created_at FROM submission_requests WHERE request_id = ?1',
      )
        .bind(requestId)
        .first<{ user_id: string; status: string; response_json: string; created_at: string }>();
      if (existing) {
        if (existing.user_id !== authed.id) {
          return jsonResponse({ ok: false, error: '请求标识冲突，请刷新页面后重试。' }, 409, origin, env);
        }
        if (existing.status === 'done' && existing.response_json) {
          try {
            const cached = JSON.parse(existing.response_json) as Record<string, unknown>;
            return jsonResponse({ ...cached, deduplicated: true }, 200, origin, env);
          } catch {
            // fall through if cached json is corrupt
          }
        }
        const ageMs = Date.now() - Date.parse(existing.created_at || '');
        if (existing.status === 'processing' && Number.isFinite(ageMs) && ageMs < 3 * 60 * 1000) {
          return jsonResponse(
            { ok: false, error: '该次提交正在处理中，请勿重复上传，稍候即可完成。' },
            409,
            origin,
            env,
          );
        }
        // Stale lock (> 3 min): reclaim it
        await env.DB.prepare(
          `UPDATE submission_requests SET status='processing', response_json='', created_at=?1 WHERE request_id=?2`,
        )
          .bind(nowIso, requestId)
          .run();
        claimedRequest = true;
      }
    }
  }

  const releaseClaim = async () => {
    if (!claimedRequest || !requestId) return;
    await env.DB.prepare('DELETE FROM submission_requests WHERE request_id = ?1').bind(requestId).run().catch(() => {});
  };
  const completeClaim = async (payload: Record<string, unknown>) => {
    if (!claimedRequest || !requestId) return;
    await env.DB.prepare(
      `UPDATE submission_requests SET status='done', response_json=?1 WHERE request_id=?2`,
    )
      .bind(JSON.stringify(payload), requestId)
      .run()
      .catch(() => {});
  };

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
    if (!ALLOWED_EXTENSIONS.has(ext)) return jsonResponse({ ok: false, error: `不支持的文件格式：${ext || safeName}` }, 400, origin, env);
    if (f.size > maxFileBytes) return jsonResponse({ ok: false, error: `单文件超过 ${env.MAX_FILE_MB || 25} MB 上限：${safeName}` }, 413, origin, env);
    totalBytes += f.size;
    if (totalBytes > maxTotalBytes) return jsonResponse({ ok: false, error: `本次上传总大小超过 ${env.MAX_TOTAL_MB || 25} MB 上限。` }, 413, origin, env);
    let uniqueName = safeName;
    let counter = 1;
    while (usedNames.has(uniqueName.toLowerCase())) {
      const dot = safeName.lastIndexOf('.');
      uniqueName = dot > 0 ? `${safeName.slice(0, dot)}-${counter}${safeName.slice(dot)}` : `${safeName}-${counter}`;
      counter++;
    }
    usedNames.add(uniqueName.toLowerCase());
    sanitizedFiles.push({ file: f, name: uniqueName });
  }
  if (sanitizedFiles.length === 0) return jsonResponse({ ok: false, error: '没有可提交的有效汇报文件。' }, 400, origin, env);

  const tags = splitList(tagsRaw, 8);
  const links = linksRaw
    ? linksRaw.split('\n').map((l) => l.trim()).filter((l) => /^https?:\/\//i.test(l)).slice(0, 6).map((url, i) => ({ label: `参考链接 ${i + 1}`, url }))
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
    const refData = await ghJson<{ object: { sha: string } }>(env, `/git/ref/heads/${encodeURIComponent(baseBranch)}`);
    const parentSha = refData.object.sha;
    const parentCommit = await ghJson<{ tree: { sha: string } }>(env, `/git/commits/${parentSha}`);

    const metaObj = {
      title,
      ...(titleEn ? { title_en: titleEn } : {}),
      speaker,
      speakerId,
      ...(linkedSchedule ? { scheduleId: linkedSchedule.id, scheduleTitle: linkedSchedule.title } : {}),
      date,
      tags,
      summary,
      links,
    };
    const metaBlob = await ghJson<{ sha: string }>(env, '/git/blobs', {
      method: 'POST',
      body: JSON.stringify({ content: JSON.stringify(metaObj, null, 2) + '\n', encoding: 'utf-8' }),
    });
    const treeEntries: { path: string; mode: string; type: string; sha: string }[] = [
      { path: `${baseDir}/meta.json`, mode: '100644', type: 'blob', sha: metaBlob.sha },
    ];
    for (const item of sanitizedFiles) {
      const b64 = bytesToBase64(new Uint8Array(await item.file.arrayBuffer()));
      const blob = await ghJson<{ sha: string }>(env, '/git/blobs', {
        method: 'POST',
        body: JSON.stringify({ content: b64, encoding: 'base64' }),
      });
      treeEntries.push({ path: `${baseDir}/${item.name}`, mode: '100644', type: 'blob', sha: blob.sha });
    }

    const newTree = await ghJson<{ sha: string }>(env, '/git/trees', {
      method: 'POST',
      body: JSON.stringify({ base_tree: parentCommit.tree.sha, tree: treeEntries }),
    });
    const newCommit = await ghJson<{ sha: string }>(env, '/git/commits', {
      method: 'POST',
      body: JSON.stringify({ message: `report: ${date} ${speaker} ${title}`, tree: newTree.sha, parents: [parentSha] }),
    });

    const shouldAutoMerge = autoMerge || isUserAdmin(authed);
    if (shouldAutoMerge) {
      await ghJson(env, `/git/refs/heads/${encodeURIComponent(baseBranch)}`, {
        method: 'PATCH',
        body: JSON.stringify({ sha: newCommit.sha }),
      });
      const schHint = linkedSchedule ? `已关联至组会「${linkedSchedule.title}」。` : '';
      const adminHint = !autoMerge && isUserAdmin(authed) ? '管理员免审核，' : '';
      const okPayload = {
        ok: true,
        mode: 'direct',
        submissionId,
        folder,
        fileCount: sanitizedFiles.length,
        message: `提交成功！${adminHint}已直接归档并触发自动构建上线（约 25 秒～2 分钟生效）。${schHint}`,
      };
      await completeClaim(okPayload);
      return jsonResponse(okPayload, 200, origin, env);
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
          `本 PR 由已认证成员 **${authed.name}** 通过网页端 \`/submit\` 自动创建。`,
          '',
          `- **提交日期**：${date}`,
          `- **提交人**：${speaker}`,
          linkedSchedule ? `- **关联组会**：${linkedSchedule.title} (\`${linkedSchedule.id}\`)` : '',
          `- **主题**：${title}`,
          `- **标签**：${tags.length ? tags.join('、') : '（未填写）'}`,
          `- **附件数**：${sanitizedFiles.length}`,
          summary ? `- **摘要**：${summary}` : '',
        ].filter(Boolean).join('\n'),
      }),
    });

    const schHint = linkedSchedule ? `已关联至组会「${linkedSchedule.title}」，管理员审核通过后约 25 秒～2 分钟上线至该场组会。` : '等待管理员审核通过后约 25 秒～2 分钟上线主页。';
    const okPayload = {
      ok: true,
      mode: 'pr',
      prNumber: pr.number,
      submissionId,
      folder,
      fileCount: sanitizedFiles.length,
      message: `提交成功！编号 #${pr.number}，${schHint}`,
    };
    await completeClaim(okPayload);
    return jsonResponse(okPayload, 200, origin, env);
  } catch (err: any) {
    await releaseClaim();
    return jsonResponse({ ok: false, error: '服务器提交失败，请稍后重试。', detail: err?.message ? String(err.message).slice(0, 200) : undefined }, 502, origin, env);
  }
}

/* ==================== Admin Report Submissions Review (PR-backed) ==================== */

interface GhPullSummary {
  number: number;
  title: string;
  created_at: string;
  head: { ref: string; sha: string };
}

interface GhPullFile {
  filename: string;
  sha: string;
  status: string;
}

interface GhContentItem {
  name: string;
  path: string;
  size: number;
  sha: string;
  type: 'file' | 'dir';
}

async function handleAdminListSubmissions(request: Request, env: Env, origin: string | null) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  if (!env.GITHUB_TOKEN) return jsonResponse({ ok: false, error: '服务端缺少 GITHUB_TOKEN 配置。' }, 500, origin, env);

  const baseBranch = env.GITHUB_BRANCH || 'main';
  try {
    const pulls = await ghJson<GhPullSummary[]>(
      env,
      `/pulls?state=open&base=${encodeURIComponent(baseBranch)}&per_page=30`,
    );
    const reportPulls = pulls.filter((p) => p.head?.ref?.startsWith('report/'));

    const submissions = await Promise.all(
      reportPulls.map(async (pr) => {
        const prFiles = await ghJson<GhPullFile[]>(env, `/pulls/${pr.number}/files?per_page=100`);
        const firstReportFile = prFiles.find((f) => f.filename.startsWith('reports/'));
        const folder = firstReportFile
          ? firstReportFile.filename.split('/').slice(0, -1).join('/')
          : '';

        let contents: GhContentItem[] = [];
        if (folder) {
          const res = await ghFetch(
            env,
            `/contents/${encodeGitHubPath(folder)}?ref=${encodeURIComponent(pr.head.sha)}`,
          );
          if (res.ok) {
            const arr = (await res.json().catch(() => [])) as GhContentItem[];
            if (Array.isArray(arr)) contents = arr.filter((c) => c.type === 'file');
          }
        }

        let meta: Record<string, unknown> = {};
        const metaItem = contents.find((c) => c.name.toLowerCase() === 'meta.json');
        if (metaItem?.sha) {
          try {
            const blob = await ghJson<{ content?: string; encoding?: string }>(env, `/git/blobs/${metaItem.sha}`);
            if (blob.content && blob.encoding === 'base64') {
              meta = JSON.parse(base64ToUtf8(blob.content)) as Record<string, unknown>;
            }
          } catch {
            meta = {};
          }
        }

        const files = contents
          .filter((c) => c.name.toLowerCase() !== 'meta.json')
          .map((c) => ({ name: c.name, path: c.path, size: Number(c.size || 0) }));

        return {
          prNumber: pr.number,
          title: pr.title,
          createdAt: pr.created_at,
          headRef: pr.head.ref,
          folder,
          meta: {
            date: String(meta.date || ''),
            speaker: String(meta.speaker || ''),
            title: String(meta.title || pr.title),
            title_en: String(meta.title_en || ''),
            scheduleId: String(meta.scheduleId || ''),
            scheduleTitle: String(meta.scheduleTitle || ''),
            tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
            summary: String(meta.summary || ''),
          },
          files,
        };
      }),
    );

    return jsonResponse({ ok: true, submissions }, 200, origin, env);
  } catch (err: any) {
    return jsonResponse(
      { ok: false, error: '获取待审核汇报列表失败。', detail: err?.message ? String(err.message).slice(0, 200) : undefined },
      502,
      origin,
      env,
    );
  }
}

async function handleAdminDownloadSubmissionFile(
  request: Request,
  env: Env,
  origin: string | null,
  prNumberRaw: string,
) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  if (!env.GITHUB_TOKEN) return jsonResponse({ ok: false, error: '服务端缺少 GITHUB_TOKEN 配置。' }, 500, origin, env);

  const prNumber = Number(prNumberRaw);
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return jsonResponse({ ok: false, error: '无效的汇报编号。' }, 400, origin, env);
  }
  const filePath = new URL(request.url).searchParams.get('path') || '';
  if (!filePath || !filePath.startsWith('reports/')) {
    return jsonResponse({ ok: false, error: '无效的文件路径。' }, 400, origin, env);
  }

  try {
    const pr = await ghJson<GhPullSummary>(env, `/pulls/${prNumber}`);
    if (!pr.head?.ref?.startsWith('report/')) {
      return jsonResponse({ ok: false, error: '该条目不是汇报提交流程。' }, 400, origin, env);
    }
    const prFiles = await ghJson<GhPullFile[]>(env, `/pulls/${prNumber}/files?per_page=100`);
    const entry = prFiles.find((f) => f.filename === filePath);
    if (!entry) {
      return jsonResponse({ ok: false, error: '未在该次提交中找到指定文件。' }, 404, origin, env);
    }

    const rawRes = await ghFetch(env, `/git/blobs/${entry.sha}`, {
      headers: { Accept: 'application/vnd.github.raw' },
    });
    if (!rawRes.ok) {
      return jsonResponse({ ok: false, error: '从仓库读取原文件失败。' }, 502, origin, env);
    }

    const fileName = filePath.split('/').pop() || 'file';
    const headers = new Headers(corsHeaders(origin, env));
    headers.set('Content-Type', 'application/octet-stream');
    headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);
    return new Response(rawRes.body, { status: 200, headers });
  } catch (err: any) {
    return jsonResponse(
      { ok: false, error: '下载原文件失败。', detail: err?.message ? String(err.message).slice(0, 200) : undefined },
      502,
      origin,
      env,
    );
  }
}

async function handleAdminApproveSubmission(
  request: Request,
  env: Env,
  origin: string | null,
  prNumberRaw: string,
) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  if (!env.GITHUB_TOKEN) return jsonResponse({ ok: false, error: '服务端缺少 GITHUB_TOKEN 配置。' }, 500, origin, env);

  const prNumber = Number(prNumberRaw);
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return jsonResponse({ ok: false, error: '无效的汇报编号。' }, 400, origin, env);
  }

  try {
    const pr = await ghJson<GhPullSummary>(env, `/pulls/${prNumber}`);
    if (!pr.head?.ref?.startsWith('report/')) {
      return jsonResponse({ ok: false, error: '该条目不是汇报提交流程。' }, 400, origin, env);
    }
    await ghJson(env, `/pulls/${prNumber}/merge`, {
      method: 'PUT',
      body: JSON.stringify({
        merge_method: 'squash',
        commit_title: `${pr.title} (#${prNumber})`,
      }),
    });
    // Best-effort cleanup of temp submission branch
    await ghFetch(env, `/git/refs/heads/${encodeGitHubPath(pr.head.ref)}`, { method: 'DELETE' }).catch(() => {});
    return jsonResponse(
      { ok: true, message: `已通过汇报 #${prNumber} 并合并上线，主页将在约 1 分钟内自动更新。` },
      200,
      origin,
      env,
    );
  } catch (err: any) {
    return jsonResponse(
      { ok: false, error: '审核通过失败，请稍后重试。', detail: err?.message ? String(err.message).slice(0, 200) : undefined },
      502,
      origin,
      env,
    );
  }
}

async function handleAdminRejectSubmission(
  request: Request,
  env: Env,
  origin: string | null,
  prNumberRaw: string,
) {
  const gate = await requireAdmin(request, env);
  if (!gate.ok) return jsonResponse({ ok: false, error: gate.error }, gate.status, origin, env);
  if (!env.GITHUB_TOKEN) return jsonResponse({ ok: false, error: '服务端缺少 GITHUB_TOKEN 配置。' }, 500, origin, env);

  const prNumber = Number(prNumberRaw);
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return jsonResponse({ ok: false, error: '无效的汇报编号。' }, 400, origin, env);
  }

  try {
    const pr = await ghJson<GhPullSummary>(env, `/pulls/${prNumber}`);
    if (!pr.head?.ref?.startsWith('report/')) {
      return jsonResponse({ ok: false, error: '该条目不是汇报提交流程。' }, 400, origin, env);
    }
    await ghJson(env, `/pulls/${prNumber}`, {
      method: 'PATCH',
      body: JSON.stringify({ state: 'closed' }),
    });
    // Best-effort cleanup of temp submission branch
    await ghFetch(env, `/git/refs/heads/${encodeGitHubPath(pr.head.ref)}`, { method: 'DELETE' }).catch(() => {});
    return jsonResponse({ ok: true, message: `已驳回汇报 #${prNumber} 并清理临时分支。` }, 200, origin, env);
  } catch (err: any) {
    return jsonResponse(
      { ok: false, error: '驳回操作失败，请稍后重试。', detail: err?.message ? String(err.message).slice(0, 200) : undefined },
      502,
      origin,
      env,
    );
  }
}

/* ==================== Router ==================== */

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method;

    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin, env) });
    if (method === 'GET' && pathname === '/') return jsonResponse({ ok: true, service: 'lab-submit', version: '3.0' }, 200, origin, env);

    // Public read endpoints
    if (method === 'GET' && pathname === '/public/members') return handlePublicMembers(env, origin);
    if (method === 'GET' && pathname === '/public/schedules') return handleListSchedules(env, origin);
    if (method === 'GET' && pathname === '/public/publications') return handleListPublications(env, origin);
    if (method === 'GET' && pathname === '/public/resources') return handleListResources(env, origin);

    // Auth & profile endpoints
    if (method === 'POST' && pathname === '/auth/register') return handleRegister(request, env, origin);
    if (method === 'POST' && pathname === '/auth/login') return handleLogin(request, env, origin);
    if (method === 'POST' && pathname === '/auth/logout') return handleLogout(request, env, origin);
    if (method === 'PATCH' && pathname === '/auth/profile') return handleUpdateOwnProfile(request, env, origin);
    if (method === 'GET' && pathname === '/auth/me') {
      const user = await getAuthenticatedUser(request, env);
      if (!user) return jsonResponse({ ok: false, error: '未登录或会话已过期。' }, 401, origin, env);
      return jsonResponse({ ok: true, user: toPublicUser(user) }, 200, origin, env);
    }

    // Admin user management (account-based is_admin / is_super_admin)
    if (method === 'GET' && pathname === '/admin/users') return handleAdminListUsers(request, env, origin);
    if (method === 'POST' && pathname === '/admin/users') return handleAdminCreateUser(request, env, origin);
    const updateMatch = pathname.match(/^\/admin\/users\/([^/]+)$/);
    if (method === 'PATCH' && updateMatch) return handleAdminUpdateUser(request, env, origin, decodeURIComponent(updateMatch[1]));
    const toggleAdminMatch = pathname.match(/^\/admin\/users\/([^/]+)\/admin$/);
    if (method === 'PATCH' && toggleAdminMatch) return handleAdminToggleAdmin(request, env, origin, decodeURIComponent(toggleAdminMatch[1]));
    const approveMatch = pathname.match(/^\/admin\/users\/([^/]+)\/approve$/);
    if (method === 'POST' && approveMatch) return handleAdminApprove(request, env, origin, decodeURIComponent(approveMatch[1]));
    const rejectMatch = pathname.match(/^\/admin\/users\/([^/]+)\/reject$/);
    if (method === 'POST' && rejectMatch) return handleAdminReject(request, env, origin, decodeURIComponent(rejectMatch[1]));
    const deleteMatch = pathname.match(/^\/admin\/users\/([^/]+)\/delete$/);
    if (method === 'POST' && deleteMatch) return handleAdminDeleteUser(request, env, origin, decodeURIComponent(deleteMatch[1]));

    // Admin report submission review (PR-backed)
    if (method === 'GET' && pathname === '/admin/submissions') return handleAdminListSubmissions(request, env, origin);
    const subFileMatch = pathname.match(/^\/admin\/submissions\/(\d+)\/file$/);
    if (method === 'GET' && subFileMatch) return handleAdminDownloadSubmissionFile(request, env, origin, subFileMatch[1]);
    const subApproveMatch = pathname.match(/^\/admin\/submissions\/(\d+)\/approve$/);
    if (method === 'POST' && subApproveMatch) return handleAdminApproveSubmission(request, env, origin, subApproveMatch[1]);
    const subRejectMatch = pathname.match(/^\/admin\/submissions\/(\d+)\/reject$/);
    if (method === 'POST' && subRejectMatch) return handleAdminRejectSubmission(request, env, origin, subRejectMatch[1]);

    // Content CRUD (lab member create & edit/delete own; admin edit/delete all)
    if (method === 'POST' && pathname === '/schedules') return handleCreateSchedule(request, env, origin);
    const schMatch = pathname.match(/^\/schedules\/([^/]+)$/);
    if (schMatch && method === 'PATCH') return handleUpdateSchedule(request, env, origin, decodeURIComponent(schMatch[1]));
    if (schMatch && method === 'DELETE') return handleDeleteSchedule(request, env, origin, decodeURIComponent(schMatch[1]));

    if (method === 'POST' && pathname === '/publications') return handleCreatePublication(request, env, origin);
    const pubMatch = pathname.match(/^\/publications\/([^/]+)$/);
    if (pubMatch && method === 'PATCH') return handleUpdatePublication(request, env, origin, decodeURIComponent(pubMatch[1]));
    if (pubMatch && method === 'DELETE') return handleDeletePublication(request, env, origin, decodeURIComponent(pubMatch[1]));

    if (method === 'POST' && pathname === '/resources') return handleCreateResource(request, env, origin);
    const resMatch = pathname.match(/^\/resources\/([^/]+)$/);
    if (resMatch && method === 'PATCH') return handleUpdateResource(request, env, origin, decodeURIComponent(resMatch[1]));
    if (resMatch && method === 'DELETE') return handleDeleteResource(request, env, origin, decodeURIComponent(resMatch[1]));

    // Report upload
    if (method === 'POST' && pathname === '/') {
      if (!env.GITHUB_TOKEN) return jsonResponse({ ok: false, error: '服务端缺少 GITHUB_TOKEN 配置。' }, 500, origin, env);
      return handleReportUpload(request, env, origin);
    }

    return jsonResponse({ ok: false, error: 'Not found' }, 404, origin, env);
  },
};
