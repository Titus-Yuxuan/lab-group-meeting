import React, { useCallback, useEffect, useState } from 'react';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { toast } from '@/components/liquid-glass/glass-toast';
import { IconCheck, IconShield, IconX } from '@/components/AcademicIcons';
import { useApp } from '@/lib/app-context';
import { useAuth, type AuthUser } from '@/lib/auth';

const ADMIN_PASS_KEY = 'lab-admin-passcode-session';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: '待审核', cls: 'acad-badge-ochre' },
  approved: { label: '已通过', cls: 'acad-badge-moss' },
  rejected: { label: '已驳回', cls: 'acad-badge-crimson' },
  disabled: { label: '已停用', cls: 'acad-badge' },
};

export function AdminPage() {
  const { isEn } = useApp();
  const { apiBase, authHeaders, isAdmin } = useAuth();

  const [adminPass, setAdminPass] = useState<string>(() => {
    try {
      return sessionStorage.getItem(ADMIN_PASS_KEY) || '';
    } catch {
      return '';
    }
  });
  const [passInput, setPassInput] = useState('');
  const [unlocked, setUnlocked] = useState<boolean>(() => Boolean(isAdmin || adminPass));
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [errorMsg, setErrorMsg] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editingEmail, setEditingEmail] = useState('');

  const headers = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json', ...authHeaders() };
    if (adminPass) h['X-Admin-Passcode'] = adminPass;
    return h;
  }, [adminPass, authHeaders]);

  const loadUsers = useCallback(async () => {
    if (!apiBase) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${apiBase}/admin/users`, { headers: headers() });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        users?: AuthUser[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        if (res.status === 401) {
          setUnlocked(false);
          try {
            sessionStorage.removeItem(ADMIN_PASS_KEY);
          } catch {
            // ignore
          }
          setAdminPass('');
        }
        setErrorMsg(data.error || '读取成员列表失败。');
        return;
      }
      setUsers(data.users || []);
      setUnlocked(true);
    } catch {
      setErrorMsg('网络请求失败，请重试。');
    } finally {
      setLoading(false);
    }
  }, [apiBase, headers]);

  useEffect(() => {
    if (unlocked && apiBase) {
      loadUsers();
    }
  }, [unlocked, apiBase, loadUsers]);

  const onUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!passInput.trim()) return;
    try {
      const res = await fetch(`${apiBase}/admin/verify`, {
        method: 'POST',
        headers: { 'X-Admin-Passcode': passInput.trim() },
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || '管理员口令不正确。');
        return;
      }
      setAdminPass(passInput.trim());
      try {
        sessionStorage.setItem(ADMIN_PASS_KEY, passInput.trim());
      } catch {
        // ignore
      }
      setPassInput('');
      setUnlocked(true);
    } catch {
      setErrorMsg('验证失败，请检查网络。');
    }
  };

  const approve = async (u: AuthUser) => {
    const res = await fetch(`${apiBase}/admin/users/${encodeURIComponent(u.id)}/approve`, {
      method: 'POST',
      headers: headers(),
      body: '{}',
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMsg(data.error || '审核通过失败。');
      return;
    }
    toast.success(`已通过 ${u.name}`, { description: data.message });
    await loadUsers();
  };

  const reject = async (u: AuthUser) => {
    const res = await fetch(`${apiBase}/admin/users/${encodeURIComponent(u.id)}/reject`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ note: '未通过管理员核验' }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMsg(data.error || '驳回失败。');
      return;
    }
    toast.success(`已驳回 ${u.name}`);
    await loadUsers();
  };

  const saveEmail = async (u: AuthUser) => {
    setErrorMsg('');
    const res = await fetch(`${apiBase}/admin/users/${encodeURIComponent(u.id)}/update-email`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ email: editingEmail.trim() }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMsg(data.error || '修改邮箱失败。');
      return;
    }
    toast.success(`已更新 ${u.name} 的绑定邮箱`);
    setEditingId('');
    setEditingEmail('');
    await loadUsers();
  };

  const deleteUser = async (u: AuthUser) => {
    if (!window.confirm(`确定删除 ${u.name} (${u.student_id}) 的账号记录？`)) return;
    const res = await fetch(`${apiBase}/admin/users/${encodeURIComponent(u.id)}/delete`, {
      method: 'POST',
      headers: headers(),
      body: '{}',
    });
    if (res.ok) {
      toast.success(`已删除 ${u.name}`);
      await loadUsers();
    }
  };

  const filtered = users.filter((u) => filter === 'all' || u.status === filter);
  const pendingCount = users.filter((u) => u.status === 'pending').length;

  const tabs: GlassTabOption<'pending' | 'approved' | 'rejected' | 'all'>[] = [
    { value: 'pending', label: isEn ? `Pending (${pendingCount})` : `待审核 (${pendingCount})` },
    { value: 'approved', label: isEn ? 'Approved' : '已通过' },
    { value: 'rejected', label: isEn ? 'Rejected' : '已驳回' },
    { value: 'all', label: isEn ? 'All' : '全部' },
  ];

  return (
    <div className="mx-auto max-w-[1040px] space-y-6 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div
          className="text-[11px] font-semibold tracking-[0.14em] uppercase"
          style={{ color: 'var(--color-accent)' }}
        >
          {isEn ? 'Admin Console' : '管理员控制台'}
        </div>
        <h1
          className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.5rem)] font-bold"
          style={{ color: 'var(--color-main-title)' }}
        >
          {isEn ? 'Member Registration Review' : '注册审核与邮箱管理'}
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isEn
            ? 'Review new registrations stored privately in D1. Approving unlocks login; if marked as a lab member, their public card (without student ID or email) is added to the Members page immediately.'
            : '审核存储在私有 D1 数据库中的注册申请。通过后立即解锁登录；若申请人勾选「是（课题组成员）」，将直接写入不含学号/邮箱的成员卡片并自动上线「课题组成员」页面；勾选「否」则不新增卡片。'}
        </p>
      </header>

      {!unlocked ? (
        <form onSubmit={onUnlock} className="paper-sheet mx-auto max-w-md space-y-4 p-7">
          <div className="flex items-center gap-2 font-editorial text-lg font-bold" style={{ color: 'var(--color-main-title)' }}>
            <IconShield className="h-5 w-5" />
            {isEn ? 'Enter Admin Passcode' : '验证管理员口令'}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Use your Worker ADMIN_PASSCODE (defaults to SUBMIT_PASSCODE if not set separately).'
              : '默认使用你在 Cloudflare Worker 中配置的 SUBMIT_PASSCODE（若单独设置了 ADMIN_PASSCODE 则使用它）。'}
          </p>
          <GlassInput
            type="password"
            value={passInput}
            onValueChange={setPassInput}
            placeholder={isEn ? 'Admin passcode' : '输入管理口令'}
            className="w-full"
          />
          {errorMsg && (
            <div className="text-xs font-semibold" style={{ color: 'var(--color-limit)' }}>
              {errorMsg}
            </div>
          )}
          <GlassButton
            type="submit"
            material="tinted"
            size="md"
            className="w-full justify-center bg-[#1E3246] text-[#FCF9F2]"
          >
            {isEn ? 'Unlock Console' : '进入审核后台'}
          </GlassButton>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <GlassTabs
              options={tabs}
              value={filter}
              onValueChange={setFilter}
              size="md"
              aria-label="Filter users"
            />
            <div className="flex gap-2">
              <GlassButton size="sm" onClick={loadUsers} disabled={loading}>
                {loading ? '刷新中...' : '刷新列表'}
              </GlassButton>
              <GlassButton
                size="sm"
                onClick={() => {
                  try {
                    sessionStorage.removeItem(ADMIN_PASS_KEY);
                  } catch {
                    // ignore
                  }
                  setAdminPass('');
                  setUnlocked(false);
                }}
              >
                锁定
              </GlassButton>
            </div>
          </div>

          {errorMsg && (
            <div
              className="rounded-xl border px-4 py-3 text-sm"
              style={{
                backgroundColor: 'var(--bg-limit)',
                borderColor: 'var(--border-limit)',
                color: 'var(--color-limit)',
              }}
            >
              {errorMsg}
            </div>
          )}

          <div className="paper-sheet overflow-x-auto p-2 sm:p-4">
            {filtered.length === 0 ? (
              <div className="py-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
                {loading ? '加载中...' : '当前分类下暂无记录。'}
              </div>
            ) : (
              <table className="acad-table w-full min-w-[720px] text-left text-sm">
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
                    return (
                      <tr key={u.id}>
                        <td>
                          <div className="font-semibold" style={{ color: 'var(--color-main-title)' }}>
                            {u.name} {u.name_en && <span className="text-xs font-normal text-[var(--color-muted)]">({u.name_en})</span>}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--color-muted)' }}>
                            <span>{u.role} {u.year && `· ${u.year}`}</span>
                            <span className={`acad-badge text-[10px] ${u.is_lab_member ? 'acad-badge-navy' : ''}`}>
                              {u.is_lab_member ? '课题组成员' : '非成员'}
                            </span>
                          </div>
                        </td>
                        <td className="font-mono text-xs">{u.student_id}</td>
                        <td>
                          {editingId === u.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="email"
                                value={editingEmail}
                                onChange={(e) => setEditingEmail(e.target.value)}
                                className="rounded border px-2 py-1 text-xs"
                                style={{
                                  backgroundColor: 'var(--bg-soft)',
                                  borderColor: 'var(--border-mid)',
                                  color: 'var(--color-body)',
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => saveEmail(u)}
                                className="acad-badge acad-badge-moss cursor-pointer"
                              >
                                保存
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId('')}
                                className="acad-badge cursor-pointer"
                              >
                                取消
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs">{u.email}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(u.id);
                                  setEditingEmail(u.email);
                                }}
                                className="cursor-pointer text-[11px] underline underline-offset-2"
                                style={{ color: 'var(--color-accent)' }}
                              >
                                修改
                              </button>
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`acad-badge ${st.cls}`}>{st.label}</span>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            {u.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => approve(u)}
                                className="acad-badge acad-badge-moss inline-flex cursor-pointer items-center gap-1"
                              >
                                <IconCheck className="h-3 w-3" /> 通过
                              </button>
                            )}
                            {u.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => reject(u)}
                                className="acad-badge acad-badge-crimson inline-flex cursor-pointer items-center gap-1"
                              >
                                <IconX className="h-3 w-3" /> 驳回
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteUser(u)}
                              className="acad-badge cursor-pointer"
                            >
                              删除
                            </button>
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
      )}
    </div>
  );
}
