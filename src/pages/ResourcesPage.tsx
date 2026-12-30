import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { GlassButton } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { toast } from '@/components/liquid-glass/glass-toast';
import { IconDownload, IconExternal, IconX } from '@/components/AcademicIcons';
import { withBase } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';
import { useLiveContent, type LiveResourceItem } from '@/lib/content';

interface ResForm {
  category: string;
  title: string;
  desc: string;
  url: string;
  internal: boolean;
}

const emptyRes = (): ResForm => ({
  category: '学术工具与检索',
  title: '',
  desc: '',
  url: '',
  internal: false,
});

export function ResourcesPage() {
  const { isEn } = useApp();
  const { user, isLabMember, isAdmin, authHeaders } = useAuth();
  const { apiBase, resources, loading, refreshResources } = useLiveContent();

  const canCreate = isLabMember || isAdmin;
  const canMutate = (item: LiveResourceItem) =>
    isAdmin || Boolean(isLabMember && user?.id && item.createdByUserId && item.createdByUserId === user.id);
  const writeHeaders = () => ({ 'Content-Type': 'application/json', ...authHeaders() });

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<LiveResourceItem | null>(null);
  const [form, setForm] = useState<ResForm>(emptyRes());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const grouped = useMemo(() => {
    const map = new Map<string, { category: string; category_en: string; items: LiveResourceItem[] }>();
    for (const r of resources) {
      if (!map.has(r.category)) {
        map.set(r.category, { category: r.category, category_en: r.category_en || r.category, items: [] });
      }
      map.get(r.category)!.items.push(r);
    }
    return [...map.values()];
  }, [resources]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyRes());
    setFormError('');
    setModalMode('create');
  };

  const openEdit = (item: LiveResourceItem) => {
    setEditing(item);
    setForm({
      category: item.category,
      title: item.title,
      desc: item.desc,
      url: item.url,
      internal: item.internal,
    });
    setFormError('');
    setModalMode('edit');
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.category.trim() || !form.title.trim() || !form.url.trim()) {
      setFormError('分类、标题与链接均为必填项。');
      return;
    }
    setSaving(true);
    try {
      const url =
        modalMode === 'create'
          ? `${apiBase}/resources`
          : `${apiBase}/resources/${encodeURIComponent(editing!.id)}`;
      const res = await fetch(url, {
        method: modalMode === 'create' ? 'POST' : 'PATCH',
        headers: writeHeaders(),
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFormError(data.error || '保存失败。');
        return;
      }
      toast.success(modalMode === 'create' ? '已新增资源' : '已更新资源');
      setModalMode(null);
      await refreshResources();
    } catch {
      setFormError('网络请求失败，请重试。');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (item: LiveResourceItem) => {
    if (!window.confirm(`确定删除资源「${item.title}」？`)) return;
    const res = await fetch(`${apiBase}/resources/${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
      headers: writeHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      toast.error(data.error || '删除失败');
      return;
    }
    toast.success('已删除资源');
    await refreshResources();
  };

  return (
    <div className="space-y-8 pt-3">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div>
          <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
            {isEn ? 'References & Templates' : '工具与模板'}
          </div>
          <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Resources & Links' : '常用资源与工具链接'}
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Live resources stored in D1. Lab members can add links and edit/delete their own; admins manage all.'
              : '实时读取 D1 数据库的模板与工具链接。课题组成员可新增并管理自己的条目，管理员可管理全部。'}
          </p>
        </div>

        {canCreate && (
          <GlassButton size="sm" material="tinted" className="bg-[#1E3246] text-[#FCF9F2]" onClick={openCreate}>
            {isEn ? '+ Add Resource' : '+ 新增资源'}
          </GlassButton>
        )}
      </header>

      {loading ? (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'Loading resources...' : '正在加载资源列表...'}
        </div>
      ) : grouped.length === 0 ? (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'No resources yet.' : '暂无资源链接。'}
        </div>
      ) : (
        grouped.map((group) => (
          <section key={group.category}>
            <div className="mb-4 flex items-center gap-3">
              <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? group.category_en : group.category}
              </h2>
              <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-light)' }} />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {group.items.map((item) => (
                <div key={item.id} className="paper-card paper-card-hover flex h-full flex-col gap-3 p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: item.internal ? 'var(--bg-author)' : 'var(--bg-fact)',
                        borderColor: item.internal ? 'var(--border-author)' : 'var(--border-fact)',
                        color: item.internal ? 'var(--color-author)' : 'var(--color-fact)',
                      }}
                    >
                      {item.internal ? <IconDownload className="h-4 w-4" /> : <IconExternal className="h-4 w-4" />}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className={`acad-badge ${item.internal ? 'acad-badge-moss' : 'acad-badge-navy'}`}>
                        {item.internal ? (isEn ? 'Template' : '本地模板') : isEn ? 'External' : '外部链接'}
                      </span>
                      {canMutate(item) && (
                        <>
                          <button type="button" onClick={() => openEdit(item)} className="acad-badge acad-badge-navy cursor-pointer">
                            编辑
                          </button>
                          <button type="button" onClick={() => onDelete(item)} className="acad-badge acad-badge-crimson cursor-pointer">
                            删除
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <a
                    href={item.internal ? withBase(item.url) : item.url}
                    target={item.internal ? undefined : '_blank'}
                    rel={item.internal ? undefined : 'noopener noreferrer'}
                    download={item.internal ? '' : undefined}
                    className="block flex-1 no-underline"
                  >
                    <h3 className="font-editorial text-[17px] font-bold" style={{ color: 'var(--color-h1)' }}>
                      {isEn ? item.title_en : item.title}
                    </h3>
                    <p className="mt-1.5 text-[13.5px] leading-[1.65]" style={{ color: 'var(--color-muted)' }}>
                      {isEn ? item.desc_en : item.desc}
                    </p>
                  </a>
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      {modalMode && createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-x-hidden overscroll-x-none bg-[#181613]/35 p-4 backdrop-blur-sm touch-pan-y"
          onClick={() => setModalMode(null)}
        >
          <form
            onSubmit={onSave}
            onClick={(e) => e.stopPropagation()}
            className="paper-sheet max-h-[calc(100vh-3rem)] w-full max-w-xl space-y-4 overflow-x-hidden overflow-y-auto overscroll-x-none p-6 sm:p-8 touch-pan-y"
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
              <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
                {modalMode === 'create' ? '新增资源链接' : '编辑资源链接'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} className="cursor-pointer rounded-full p-1 hover:bg-black/5">
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>所属分类 *</label>
              <GlassInput value={form.category} onValueChange={(v) => setForm((s) => ({ ...s, category: v }))} placeholder="如：学术工具与检索" className="w-full" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>标题 *</label>
              <GlassInput value={form.title} onValueChange={(v) => setForm((s) => ({ ...s, title: v }))} placeholder="如：Google Scholar" className="w-full" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>链接地址 *</label>
              <GlassInput value={form.url} onValueChange={(v) => setForm((s) => ({ ...s, url: v }))} placeholder="https://..." className="w-full" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>简介说明</label>
              <textarea
                value={form.desc}
                onChange={(e) => setForm((s) => ({ ...s, desc: e.target.value }))}
                rows={2}
                className="w-full resize-y rounded-xl border px-3.5 py-2 text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border-mid)', color: 'var(--color-body)' }}
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none" style={{ color: 'var(--color-body)' }}>
              <input
                type="checkbox"
                checked={form.internal}
                onChange={(e) => setForm((s) => ({ ...s, internal: e.target.checked }))}
                className="h-4 w-4 cursor-pointer accent-[#1E3246]"
              />
              <span>本地模板 / 站内文件</span>
            </label>

            {formError && (
              <div className="rounded-xl border px-4 py-2.5 text-sm" style={{ backgroundColor: 'var(--bg-limit)', borderColor: 'var(--border-limit)', color: 'var(--color-limit)' }}>
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 border-t pt-4" style={{ borderColor: 'var(--border-light)' }}>
              <GlassButton type="button" size="sm" onClick={() => setModalMode(null)}>取消</GlassButton>
              <GlassButton type="submit" size="sm" material="tinted" disabled={saving} className="bg-[#1E3246] text-[#FCF9F2]">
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
