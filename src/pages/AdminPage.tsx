import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { toast } from '@/components/liquid-glass/glass-toast';
import { IconCheck, IconSearch, IconShield, IconX } from '@/components/AcademicIcons';
import { useApp } from '@/lib/app-context';
import { useAuth, type AuthUser } from '@/lib/auth';
import { useLiveMembers } from '@/lib/members';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: '待审核', cls: 'acad-badge-ochre' },
  approved: { label: '已通过', cls: 'acad-badge-moss' },
  rejected: { label: '已驳回', cls: 'acad-badge-crimson' },
  disabled: { label: '已停用', cls: 'acad-badge' },
};

const ROLE_OPTIONS = [
  { value: 'PI', label: '负责人 / 教授' },
  { value: 'Postdoc', label: '博士后' },
  { value: 'PhD', label: '博士研究生' },
  { value: 'Master', label: '硕士研究生' },
  { value: 'Undergrad', label: '本科生' },
  { value: 'Alumni', label: '校友 / 已毕业' },
] as const;

const STATUS_OPTIONS = [
  { value: 'approved', label: '已通过' },
  { value: 'pending', label: '待审核' },
  { value: 'rejected', label: '已驳回' },
  { value: 'disabled', label: '已停用' },
] as const;

interface UserFormState {
  name: string;
  name_en: string;
  student_id: string;
  email: string;
  password: string;
  role: string;
  status: string;
  is_lab_member: boolean;
  is_admin: boolean;
  year: string;
  focus: string;
  homepage: string;
  bio: string;
}

const emptyForm = (): UserFormState => ({
  name: '',
  name_en: '',
  student_id: '',
  email: '',
  password: '',
  role: 'Master',
  status: 'approved',
  is_lab_member: true,
  is_admin: false,
  year: String(new Date().getFullYear()),
  focus: '',
  homepage: '',
  bio: '',
});

export function AdminPage() {
  const { isEn, prefix } = useApp();
  const { apiBase, authHeaders, loading: authLoading, user: me, isAdmin, isSuperAdmin } = useAuth();
  const { refreshMembers } = useLiveMembers();

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'disabled' | 'all'>('all');
  const [search, setSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [detailUser, setDetailUser] = useState<AuthUser | null>(null);
  const [form, setForm] = useState<UserFormState>(emptyForm());
  const [formError, setFormError] = useState('');
  const [formField, setFormField] = useState('');
  const [saving, setSaving] = useState(false);

  const headers = useCallback((): Record<string, string> => {
    return { 'Content-Type': 'application/json', ...authHeaders() };
  }, [authHeaders]);

  const canTouch = (target: AuthUser) => {
    if (isSuperAdmin) return true;
    return !target.is_admin && !target.is_super_admin;
  };

  const loadUsers = useCallback(async () => {
    if (!apiBase || !isAdmin) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${apiBase}/admin/users`, { headers: headers(), cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; users?: AuthUser[]; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || '读取用户列表失败。');
        return;
      }
      setUsers(data.users || []);
    } catch {
      setErrorMsg('网络请求失败，请重试。');
    } finally {
      setLoading(false);
    }
  }, [apiBase, isAdmin, headers]);

  useEffect(() => {
    if (isAdmin && apiBase) loadUsers();
  }, [isAdmin, apiBase, loadUsers]);

  const openCreate = () => {
    setEditingUser(null);
    setForm(emptyForm());
    setFormError('');
    setFormField('');
    setModalMode('create');
  };

  const openEdit = (u: AuthUser) => {
    setEditingUser(u);
    setForm({
      name: u.name || '',
      name_en: u.name_en || '',
      student_id: u.student_id || '',
      email: u.email || '',
      password: '',
      role: u.role || 'Master',
      status: u.status || 'approved',
      is_lab_member: Boolean(u.is_lab_member),
      is_admin: Boolean(u.is_admin),
      year: u.year || '',
      focus: u.focus || '',
      homepage: u.homepage || '',
      bio: u.bio || '',
    });
    setFormError('');
    setFormField('');
    setModalMode('edit');
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingUser(null);
    setFormError('');
    setFormField('');
  };

  const onSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormField('');

    if (!form.name.trim()) return setFormError('请填写姓名。');
    if (!form.student_id.trim()) {
      setFormField('student_id');
      return setFormError('请填写学号。');
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormField('email');
      return setFormError('请填写有效的邮箱地址。');
    }
    if (modalMode === 'create' && form.password.length < 6) return setFormError('初始密码至少需要 6 位字符。');
    if (modalMode === 'edit' && form.password && form.password.length < 6) return setFormError('重置密码至少需要 6 位字符。');

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        name_en: form.name_en.trim(),
        student_id: form.student_id.trim(),
        email: form.email.trim(),
        role: form.role,
        status: form.status,
        is_lab_member: form.is_lab_member,
        year: form.year.trim(),
        focus: form.focus.trim(),
        homepage: form.homepage.trim(),
        bio: form.bio.trim(),
      };
      if (isSuperAdmin && !editingUser?.is_super_admin) {
        payload.is_admin = form.is_admin;
      }
      if (form.password) payload.password = form.password;

      const url =
        modalMode === 'create'
          ? `${apiBase}/admin/users`
          : `${apiBase}/admin/users/${encodeURIComponent(editingUser!.id)}`;
      const res = await fetch(url, {
        method: modalMode === 'create' ? 'POST' : 'PATCH',
        headers: headers(),
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; field?: string; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setFormField(data.field || '');
        setFormError(data.error || '保存失败，请稍后重试。');
        return;
      }
      toast.success(modalMode === 'create' ? '已新增用户' : '已保存修改', { description: data.message });
      closeModal();
      await Promise.all([loadUsers(), refreshMembers()]);
    } catch {
      setFormError('网络请求失败，请重试。');
    } finally {
      setSaving(false);
    }
  };

  const approve = async (u: AuthUser) => {
    const res = await fetch(`${apiBase}/admin/users/${encodeURIComponent(u.id)}/approve`, {
      method: 'POST',
      headers: headers(),
      body: '{}',
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) return setErrorMsg(data.error || '审核通过失败。');
    toast.success(`已通过 ${u.name}`, { description: data.message });
    await Promise.all([loadUsers(), refreshMembers()]);
  };

  const reject = async (u: AuthUser) => {
    const res = await fetch(`${apiBase}/admin/users/${encodeURIComponent(u.id)}/reject`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ note: '未通过管理员核验' }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) return setErrorMsg(data.error || '驳回失败。');
    toast.success(`已驳回 ${u.name}`);
    await Promise.all([loadUsers(), refreshMembers()]);
  };

  const toggleAdminRole = async (u: AuthUser) => {
    const next = !u.is_admin;
    const label = next ? `确认任命「${u.name}」为管理员？` : `确认取消「${u.name}」的管理员权限？`;
    if (!window.confirm(label)) return;
    const res = await fetch(`${apiBase}/admin/users/${encodeURIComponent(u.id)}/admin`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({ is_admin: next }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) return setErrorMsg(data.error || '操作失败。');
    toast.success(data.message || '权限已更新');
    await loadUsers();
  };

  const deleteUser = async (u: AuthUser) => {
    if (!window.confirm(`确定彻底删除 ${u.name} (${u.student_id}) 的账号记录？`)) return;
    const res = await fetch(`${apiBase}/admin/users/${encodeURIComponent(u.id)}/delete`, {
      method: 'POST',
      headers: headers(),
      body: '{}',
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) return setErrorMsg(data.error || '删除失败。');
    toast.success(`已删除 ${u.name}`, { description: data.message });
    if (detailUser?.id === u.id) setDetailUser(null);
    await Promise.all([loadUsers(), refreshMembers()]);
  };

  const counts = useMemo(() => {
    const c = { pending: 0, approved: 0, rejected: 0, disabled: 0, all: users.length };
    for (const u of users) {
      if (u.status in c) c[u.status as keyof typeof c]++;
    }
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter !== 'all' && u.status !== filter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.name_en.toLowerCase().includes(q) ||
        u.student_id.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, filter, search]);

  const tabs: GlassTabOption<'pending' | 'approved' | 'rejected' | 'disabled' | 'all'>[] = [
    { value: 'all', label: `全部 (${counts.all})` },
    { value: 'pending', label: `待审核 (${counts.pending})` },
    { value: 'approved', label: `已通过 (${counts.approved})` },
    { value: 'rejected', label: `已驳回 (${counts.rejected})` },
    { value: 'disabled', label: `已停用 (${counts.disabled})` },
  ];

  if (authLoading) {
    return (
      <div className="mx-auto max-w-[680px] pt-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
        {isEn ? 'Checking permissions...' : '正在校验管理员权限...'}
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-[640px] pt-8">
        <div className="paper-sheet space-y-5 p-8 text-center sm:p-11">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-mid)', color: 'var(--color-main-title)' }}>
            <IconShield className="h-7 w-7" />
          </div>
          <h1 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Administrator Access Only' : '仅限管理员访问'}
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Please sign in with an account that has administrator permissions.'
              : '请先使用具备管理员权限的账号登录。'}
          </p>
          <div className="flex justify-center gap-3 pt-1">
            <GlassButton asChild material="tinted" size="md" className="bg-[#1E3246] text-[#FCF9F2]">
              <Link to={`${prefix}/auth`}>{me ? '返回个人中心' : '去登录'}</Link>
            </GlassButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-6 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
          <span>{isEn ? 'Admin Console' : '管理员控制台'}</span>
          <span className={`acad-badge text-[10px] normal-case ${isSuperAdmin ? 'acad-badge-ochre' : 'acad-badge-navy'}`}>
            {isSuperAdmin ? '超级管理员' : '管理员'}
          </span>
        </div>
        <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.5rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'User Management & Review' : '用户管理与注册审核'}
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isSuperAdmin
            ? '当前为超级管理员，可管理全部用户并任命/取消普通管理员。D1 数据实时同步至成员页。'
            : '当前为普通管理员，可审核并管理普通成员（不可编辑、停用或删除超级管理员及其他管理员）。'}
        </p>
      </header>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <GlassTabs options={tabs} value={filter} onValueChange={setFilter} size="sm" aria-label="Filter users" />
          <div className="flex flex-wrap items-center gap-2">
            <GlassButton size="sm" material="tinted" className="bg-[#1E3246] text-[#FCF9F2]" onClick={openCreate}>
              + 新增用户
            </GlassButton>
            <GlassButton size="sm" onClick={loadUsers} disabled={loading}>
              {loading ? '刷新中...' : '刷新'}
            </GlassButton>
          </div>
        </div>

        <div className="max-w-md">
          <GlassInput
            value={search}
            onValueChange={setSearch}
            start={<IconSearch className="h-4 w-4" />}
            placeholder="搜索姓名、英文名、学号或邮箱..."
            className="w-full"
          />
        </div>

        {errorMsg && (
          <div className="rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: 'var(--bg-limit)', borderColor: 'var(--border-limit)', color: 'var(--color-limit)' }}>
            {errorMsg}
          </div>
        )}

        <div className="paper-sheet overflow-x-auto p-2 sm:p-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
              {loading ? '加载中...' : '没有匹配的用户记录。'}
            </div>
          ) : (
            <table className="acad-table w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr>
                  <th>姓名 / 身份</th>
                  <th>学号</th>
                  <th>绑定邮箱</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const st = STATUS_BADGE[u.status] || STATUS_BADGE.pending;
                  const editable = canTouch(u);
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold" style={{ color: 'var(--color-main-title)' }}>
                          <span>{u.name}</span>
                          {u.name_en && <span className="text-xs font-normal" style={{ color: 'var(--color-muted)' }}>({u.name_en})</span>}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--color-muted)' }}>
                          {u.is_super_admin ? (
                            <span className="acad-badge acad-badge-ochre text-[10px]">超管</span>
                          ) : u.is_admin ? (
                            <span className="acad-badge acad-badge-plum text-[10px]">管理员</span>
                          ) : null}
                          <span>{u.role} {u.year && `· ${u.year}`}</span>
                          <span className={`acad-badge text-[10px] ${u.is_lab_member ? 'acad-badge-navy' : ''}`}>
                            {u.is_lab_member ? '课题组成员' : '非成员'}
                          </span>
                        </div>
                      </td>
                      <td className="font-mono text-xs">{u.student_id}</td>
                      <td className="font-mono text-xs">{u.email}</td>
                      <td>
                        <span className={`acad-badge ${st.cls}`}>{st.label}</span>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" onClick={() => setDetailUser(u)} className="acad-badge cursor-pointer">
                            详情
                          </button>
                          {u.status === 'pending' && editable && (
                            <>
                              <button type="button" onClick={() => approve(u)} className="acad-badge acad-badge-moss inline-flex cursor-pointer items-center gap-1">
                                <IconCheck className="h-3 w-3" /> 通过
                              </button>
                              <button type="button" onClick={() => reject(u)} className="acad-badge acad-badge-crimson inline-flex cursor-pointer items-center gap-1">
                                <IconX className="h-3 w-3" /> 驳回
                              </button>
                            </>
                          )}
                          {isSuperAdmin && u.status === 'approved' && !u.is_super_admin && u.id !== me?.id && (
                            <button
                              type="button"
                              onClick={() => toggleAdminRole(u)}
                              className="acad-badge acad-badge-plum cursor-pointer"
                            >
                              {u.is_admin ? '取消管理员' : '设为管理员'}
                            </button>
                          )}
                          {editable && (
                            <button type="button" onClick={() => openEdit(u)} className="acad-badge acad-badge-navy cursor-pointer">
                              编辑
                            </button>
                          )}
                          {editable && !u.is_super_admin && u.id !== me?.id && (
                            <button type="button" onClick={() => deleteUser(u)} className="acad-badge acad-badge-crimson cursor-pointer">
                              删除
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Full Applicant / User Detail Modal */}
      {detailUser && createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-x-hidden overscroll-x-none bg-[#181613]/35 p-4 backdrop-blur-sm touch-pan-y"
          onClick={() => setDetailUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="paper-sheet max-h-[calc(100vh-3rem)] w-full max-w-xl space-y-5 overflow-x-hidden overflow-y-auto overscroll-x-none p-6 sm:p-8 touch-pan-y"
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
              <div>
                <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
                  申请 / 用户完整信息
                </h2>
                <div className="mt-0.5 text-xs" style={{ color: 'var(--color-muted)' }}>
                  ID: <span className="font-mono">{detailUser.id}</span>
                </div>
              </div>
              <button type="button" onClick={() => setDetailUser(null)} className="cursor-pointer rounded-full p-1 hover:bg-black/5">
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-3.5 text-sm sm:grid-cols-2">
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>姓名</dt><dd className="mt-0.5 font-semibold" style={{ color: 'var(--color-main-title)' }}>{detailUser.name}</dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>英文名 / 拼音</dt><dd className="mt-0.5">{detailUser.name_en || '（未填写）'}</dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>学号</dt><dd className="mt-0.5 font-mono">{detailUser.student_id}</dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>绑定邮箱</dt><dd className="mt-0.5 break-all font-mono">{detailUser.email}</dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>是否为课题组成员</dt><dd className="mt-0.5"><span className={`acad-badge ${detailUser.is_lab_member ? 'acad-badge-navy' : ''}`}>{detailUser.is_lab_member ? '是' : '否'}</span></dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>管理权限</dt><dd className="mt-0.5">{detailUser.is_super_admin ? '超级管理员' : detailUser.is_admin ? '管理员' : '普通用户'}</dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>身份 / 年份</dt><dd className="mt-0.5">{ROLE_OPTIONS.find((r) => r.value === detailUser.role)?.label || detailUser.role}{detailUser.year ? ` · ${detailUser.year}` : ''}</dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>当前状态</dt><dd className="mt-0.5"><span className={`acad-badge ${(STATUS_BADGE[detailUser.status] || STATUS_BADGE.pending).cls}`}>{(STATUS_BADGE[detailUser.status] || STATUS_BADGE.pending).label}</span></dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>研究方向</dt><dd className="mt-0.5">{detailUser.focus || '（未填写）'}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>个人主页</dt><dd className="mt-0.5 break-all">{detailUser.homepage ? <a href={detailUser.homepage} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2" style={{ color: 'var(--color-fact)' }}>{detailUser.homepage}</a> : '（未填写）'}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>简短简介</dt><dd className="mt-0.5 whitespace-pre-wrap leading-relaxed">{detailUser.bio || '（未填写）'}</dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>申请时间</dt><dd className="mt-0.5 font-mono text-xs">{detailUser.created_at ? new Date(detailUser.created_at).toLocaleString('zh-CN') : '—'}</dd></div>
              <div><dt className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>审核时间</dt><dd className="mt-0.5 font-mono text-xs">{detailUser.reviewed_at ? new Date(detailUser.reviewed_at).toLocaleString('zh-CN') : '尚未审核'}</dd></div>
            </dl>

            <div className="flex flex-wrap justify-end gap-2 border-t pt-4" style={{ borderColor: 'var(--border-light)' }}>
              {detailUser.status === 'pending' && canTouch(detailUser) && (
                <>
                  <GlassButton size="sm" material="tinted" className="bg-[#2E7D32] text-[#FCF9F2]" onClick={async () => { const t = detailUser; setDetailUser(null); await approve(t); }}>通过审核</GlassButton>
                  <GlassButton size="sm" onClick={async () => { const t = detailUser; setDetailUser(null); await reject(t); }}>驳回</GlassButton>
                </>
              )}
              {canTouch(detailUser) && (
                <GlassButton size="sm" material="tinted" className="bg-[#1E3246] text-[#FCF9F2]" onClick={() => { const t = detailUser; setDetailUser(null); openEdit(t); }}>编辑</GlassButton>
              )}
              <GlassButton size="sm" onClick={() => setDetailUser(null)}>关闭</GlassButton>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Create / Edit Modal */}
      {modalMode && createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-x-hidden overscroll-x-none bg-[#181613]/35 p-4 backdrop-blur-sm touch-pan-y"
          onClick={closeModal}
        >
          <form
            onSubmit={onSaveForm}
            onClick={(e) => e.stopPropagation()}
            className="paper-sheet max-h-[calc(100vh-3rem)] w-full max-w-2xl space-y-5 overflow-x-hidden overflow-y-auto overscroll-x-none p-6 sm:p-8 touch-pan-y"
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
              <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
                {modalMode === 'create' ? '新增用户' : `编辑用户：${editingUser?.name}`}
              </h2>
              <button type="button" onClick={closeModal} className="cursor-pointer rounded-full p-1 hover:bg-black/5">
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>姓名 *</label>
                <GlassInput value={form.name} onValueChange={(v) => setForm((s) => ({ ...s, name: v }))} placeholder="如：张明" className="w-full" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>英文名 / 拼音（选填）</label>
                <GlassInput value={form.name_en} onValueChange={(v) => setForm((s) => ({ ...s, name_en: v }))} placeholder="e.g. Ming Zhang" className="w-full" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>学号 *</label>
                <GlassInput value={form.student_id} onValueChange={(v) => { setForm((s) => ({ ...s, student_id: v })); if (formField === 'student_id') { setFormField(''); setFormError(''); } }} placeholder="20260001" className="w-full" />
                {formField === 'student_id' && formError && <div className="text-xs font-semibold" style={{ color: 'var(--color-limit)' }}>{formError}</div>}
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>绑定邮箱 *</label>
                <GlassInput type="email" value={form.email} onValueChange={(v) => { setForm((s) => ({ ...s, email: v })); if (formField === 'email') { setFormField(''); setFormError(''); } }} placeholder="name@example.edu" className="w-full" />
                {formField === 'email' && formError && <div className="text-xs font-semibold" style={{ color: 'var(--color-limit)' }}>{formError}</div>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>{modalMode === 'create' ? '初始密码（至少 6 位）*' : '重置密码（留空表示不修改）'}</label>
                <GlassInput type="password" value={form.password} onValueChange={(v) => setForm((s) => ({ ...s, password: v }))} placeholder={modalMode === 'create' ? '至少 6 位' : '留空则保持原密码'} className="w-full" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>加入 / 入学年份（选填）</label>
                <GlassInput value={form.year} onValueChange={(v) => setForm((s) => ({ ...s, year: v }))} placeholder="2026" className="w-full" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>是否为课题组成员？</label>
                <div className="flex items-center gap-6">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none" style={{ color: 'var(--color-body)' }}>
                    <input type="radio" name="admin_is_lab_member" checked={form.is_lab_member} onChange={() => setForm((s) => ({ ...s, is_lab_member: true }))} className="h-4 w-4 cursor-pointer accent-[#1E3246]" />
                    <span>是</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none" style={{ color: 'var(--color-body)' }}>
                    <input type="radio" name="admin_is_lab_member" checked={!form.is_lab_member} onChange={() => setForm((s) => ({ ...s, is_lab_member: false }))} className="h-4 w-4 cursor-pointer accent-[#1E3246]" />
                    <span>否</span>
                  </label>
                </div>
              </div>

              {isSuperAdmin && !editingUser?.is_super_admin && editingUser?.id !== me?.id && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>是否为管理员？</label>
                  <div className="flex items-center gap-6">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none" style={{ color: 'var(--color-body)' }}>
                      <input type="radio" name="admin_is_admin" checked={form.is_admin} onChange={() => setForm((s) => ({ ...s, is_admin: true }))} className="h-4 w-4 cursor-pointer accent-[#1E3246]" />
                      <span>是</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none" style={{ color: 'var(--color-body)' }}>
                      <input type="radio" name="admin_is_admin" checked={!form.is_admin} onChange={() => setForm((s) => ({ ...s, is_admin: false }))} className="h-4 w-4 cursor-pointer accent-[#1E3246]" />
                      <span>否</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>身份</label>
                <div className="flex flex-wrap gap-1.5">
                  {ROLE_OPTIONS.map((opt) => (
                    <button key={opt.value} type="button" onClick={() => setForm((s) => ({ ...s, role: opt.value }))} className={`acad-badge cursor-pointer border px-2.5 py-1 text-xs ${form.role === opt.value ? 'active' : ''}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>账号状态</label>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_OPTIONS.map((opt) => (
                    <button key={opt.value} type="button" onClick={() => setForm((s) => ({ ...s, status: opt.value }))} className={`acad-badge cursor-pointer border px-2.5 py-1 text-xs ${form.status === opt.value ? 'active' : ''}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>研究方向（逗号分隔，选填）</label>
                <GlassInput value={form.focus} onValueChange={(v) => setForm((s) => ({ ...s, focus: v }))} placeholder="多模态学习, 可信 AI" className="w-full" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>个人主页（选填）</label>
                <GlassInput value={form.homepage} onValueChange={(v) => setForm((s) => ({ ...s, homepage: v }))} placeholder="https://..." className="w-full" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>简短简介（选填）</label>
              <textarea value={form.bio} onChange={(e) => setForm((s) => ({ ...s, bio: e.target.value }))} rows={2} className="w-full resize-y rounded-xl border px-3.5 py-2 text-sm outline-none" style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border-mid)', color: 'var(--color-body)' }} />
            </div>

            {formError && !formField && (
              <div className="rounded-xl border px-4 py-2.5 text-sm" style={{ backgroundColor: 'var(--bg-limit)', borderColor: 'var(--border-limit)', color: 'var(--color-limit)' }}>
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 border-t pt-4" style={{ borderColor: 'var(--border-light)' }}>
              <GlassButton type="button" size="md" onClick={closeModal}>取消</GlassButton>
              <GlassButton type="submit" size="md" material="tinted" disabled={saving} className="bg-[#1E3246] text-[#FCF9F2]">
                {saving ? '保存中...' : modalMode === 'create' ? '确认新增' : '保存修改'}
              </GlassButton>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </div>
  );
}
