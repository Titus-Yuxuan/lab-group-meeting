import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { toast } from '@/components/liquid-glass/glass-toast';
import { IconCheck, IconCopy, IconExternal, IconSearch, IconX } from '@/components/AcademicIcons';
import type { PublicationItem } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';
import { useLiveContent, type LivePublicationItem } from '@/lib/content';

interface PubForm {
  year: string;
  type: 'conference' | 'journal' | 'preprint';
  title: string;
  authors: string;
  venue: string;
  tags: string;
  pdf: string;
  code: string;
  doi: string;
  bibtex: string;
}

const emptyPub = (): PubForm => ({
  year: String(new Date().getFullYear()),
  type: 'conference',
  title: '',
  authors: '',
  venue: '',
  tags: '',
  pdf: '',
  code: '',
  doi: '',
  bibtex: '',
});

export function PublicationsPage() {
  const { isEn } = useApp();
  const { user, isLabMember, isAdmin, authHeaders } = useAuth();
  const { apiBase, publications, loading, refreshPublications } = useLiveContent();

  const canCreate = isLabMember || isAdmin;
  const canMutate = (p: LivePublicationItem) =>
    isAdmin || Boolean(isLabMember && user?.id && p.createdByUserId && p.createdByUserId === user.id);
  const writeHeaders = () => ({ 'Content-Type': 'application/json', ...authHeaders() });

  const [keyword, setKeyword] = useState('');
  const [year, setYear] = useState('__all__');
  const [type, setType] = useState('all');
  const [copiedId, setCopiedId] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<PublicationItem | null>(null);
  const [form, setForm] = useState<PubForm>(emptyPub());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const years = useMemo(
    () => [...new Set(publications.map((p) => String(p.year)))].sort((a, b) => b.localeCompare(a)),
    [publications],
  );

  const yearOptions = [
    { value: '__all__', label: isEn ? 'All Years' : '全部年份' },
    ...years.map((y) => ({ value: y, label: y })),
  ];

  const typeLabel = (t: string) => {
    const zh: Record<string, string> = { conference: '会议', journal: '期刊', preprint: '预印本' };
    const en: Record<string, string> = { conference: 'Conference', journal: 'Journal', preprint: 'Preprint' };
    return (isEn ? en : zh)[t] || t;
  };

  const typeTabs: GlassTabOption<string>[] = [
    { value: 'all', label: isEn ? `All (${publications.length})` : `全部 (${publications.length})` },
    { value: 'conference', label: typeLabel('conference') },
    { value: 'journal', label: typeLabel('journal') },
    { value: 'preprint', label: typeLabel('preprint') },
  ];

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return [...publications]
      .filter((p) => {
        if (year !== '__all__' && String(p.year) !== year) return false;
        if (type !== 'all' && p.type !== type) return false;
        if (q) {
          const hay = [p.title, p.authors, p.venue, ...(p.tags || [])].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.year - a.year);
  }, [publications, keyword, year, type]);

  const copyBib = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(
        isEn ? 'BibTeX Copied' : '已复制 BibTeX',
        { description: isEn ? 'Ready to paste into your manuscript.' : '可直接粘贴至论文参考文献。' },
      );
      setTimeout(() => setCopiedId((curr) => (curr === id ? '' : curr)), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyPub());
    setFormError('');
    setModalMode('create');
  };

  const openEdit = (p: PublicationItem) => {
    setEditing(p);
    setForm({
      year: String(p.year),
      type: (['conference', 'journal', 'preprint'].includes(p.type) ? p.type : 'conference') as PubForm['type'],
      title: p.title,
      authors: p.authors,
      venue: p.venue,
      tags: (p.tags || []).join('，'),
      pdf: p.pdf || '',
      code: p.code || '',
      doi: p.doi || '',
      bibtex: p.bibtex || '',
    });
    setFormError('');
    setModalMode('edit');
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim()) {
      setFormError('请填写论文标题。');
      return;
    }
    setSaving(true);
    try {
      const url =
        modalMode === 'create'
          ? `${apiBase}/publications`
          : `${apiBase}/publications/${encodeURIComponent(editing!.id)}`;
      const res = await fetch(url, {
        method: modalMode === 'create' ? 'POST' : 'PATCH',
        headers: writeHeaders(),
        body: JSON.stringify({ ...form, year: Number(form.year) || new Date().getFullYear() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFormError(data.error || '保存失败。');
        return;
      }
      toast.success(modalMode === 'create' ? '已新增成果' : '已更新成果');
      setModalMode(null);
      await refreshPublications();
    } catch {
      setFormError('网络请求失败，请重试。');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (p: PublicationItem) => {
    if (!window.confirm(`确定删除成果「${p.title}」？`)) return;
    const res = await fetch(`${apiBase}/publications/${encodeURIComponent(p.id)}`, {
      method: 'DELETE',
      headers: writeHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      toast.error(data.error || '删除失败');
      return;
    }
    toast.success('已删除成果');
    await refreshPublications();
  };

  return (
    <div className="space-y-6 pt-3">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div>
          <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
            {isEn ? `Bibliography · ${publications.length} Papers` : `学术成果 · 共 ${publications.length} 篇`}
          </div>
          <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Publications' : '科研成果与论文发表'}
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Live publications stored in D1. Lab members can add papers and edit/delete their own; admins manage all.'
              : '实时展示课题组论文与预印本，支持一键复制 BibTeX。课题组成员可新增并管理自己的条目，管理员可管理全部。'}
          </p>
        </div>

        {canCreate && (
          <GlassButton size="sm" material="tinted" className="bg-[#1E3246] text-[#FCF9F2]" onClick={openCreate}>
            {isEn ? '+ Add Paper' : '+ 新增成果'}
          </GlassButton>
        )}
      </header>

      <div className="paper-sheet space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <GlassInput
              value={keyword}
              onValueChange={setKeyword}
              placeholder={isEn ? 'Search title, author, venue...' : '搜索标题、作者或期刊/会议...'}
              start={<IconSearch className="h-4 w-4" />}
              clearable
              className="w-full"
            />
          </div>
          <GlassSelect
            label={isEn ? 'Year' : '年份'}
            options={yearOptions}
            value={year}
            onValueChange={(v) => setYear(v || '__all__')}
            className="w-[152px]"
          />
        </div>

        <div>
          <GlassTabs
            options={typeTabs}
            value={type}
            onValueChange={setType}
            size="sm"
            aria-label={isEn ? 'Filter by type' : '按类型筛选'}
          />
        </div>
      </div>

      {loading ? (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'Loading publications...' : '正在加载成果列表...'}
        </div>
      ) : filtered.length > 0 ? (
        <div className="space-y-4">
          {filtered.map((p) => (
            <article key={p.id} className="paper-card p-6 sm:p-7">
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                <span className="acad-badge acad-badge-navy font-mono">{p.year}</span>
                <span className="acad-badge acad-badge-ochre">{typeLabel(p.type)}</span>
                {p.tags.map((t) => (
                  <span key={t} className="acad-badge">{t}</span>
                ))}
              </div>
              <h3 className="font-editorial text-[19px] font-bold leading-snug" style={{ color: 'var(--color-main-title)' }}>
                {p.title}
              </h3>
              <div className="mt-1.5 text-[14px]" style={{ color: 'var(--color-text)' }}>
                {p.authors}
              </div>
              <div className="mt-0.5 font-editorial text-[14px] italic" style={{ color: 'var(--color-muted)' }}>
                {p.venue}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {p.pdf && (
                    <GlassButton asChild size="sm" icon={<IconExternal className="h-3.5 w-3.5" />} iconPosition="end">
                      <a href={p.pdf} target="_blank" rel="noopener noreferrer">PDF</a>
                    </GlassButton>
                  )}
                  {p.code && (
                    <GlassButton asChild size="sm" icon={<IconExternal className="h-3.5 w-3.5" />} iconPosition="end">
                      <a href={p.code} target="_blank" rel="noopener noreferrer">Code</a>
                    </GlassButton>
                  )}
                  {p.doi && (
                    <GlassButton asChild size="sm" icon={<IconExternal className="h-3.5 w-3.5" />} iconPosition="end">
                      <a href={`https://doi.org/${p.doi}`} target="_blank" rel="noopener noreferrer">DOI</a>
                    </GlassButton>
                  )}
                  {p.bibtex && (
                    <GlassButton
                      size="sm"
                      material={copiedId === p.id ? 'tinted' : 'clear'}
                      className={copiedId === p.id ? '!bg-[#2E7D32] !text-[#FCF9F2]' : ''}
                      icon={copiedId === p.id ? <IconCheck className="h-3.5 w-3.5" /> : <IconCopy className="h-3.5 w-3.5" />}
                      onClick={() => copyBib(p.id, p.bibtex)}
                    >
                      {copiedId === p.id ? (isEn ? 'Copied' : '已复制') : 'BibTeX'}
                    </GlassButton>
                  )}
                </div>

                {canMutate(p) && (
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => openEdit(p)} className="acad-badge acad-badge-navy cursor-pointer">
                      编辑
                    </button>
                    <button type="button" onClick={() => onDelete(p)} className="acad-badge acad-badge-crimson cursor-pointer">
                      删除
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'No publications match your filter.' : '未找到符合条件的论文记录。'}
        </div>
      )}

      {modalMode && createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-x-hidden overscroll-x-none bg-[#181613]/35 p-4 backdrop-blur-sm touch-pan-y"
          onClick={() => setModalMode(null)}
        >
          <form
            onSubmit={onSave}
            onClick={(e) => e.stopPropagation()}
            className="paper-sheet max-h-[calc(100vh-3rem)] w-full max-w-2xl space-y-4 overflow-x-hidden overflow-y-auto overscroll-x-none p-6 sm:p-8 touch-pan-y"
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
              <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
                {modalMode === 'create' ? '新增科研成果' : '编辑科研成果'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} className="cursor-pointer rounded-full p-1 hover:bg-black/5">
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>论文标题 *</label>
              <GlassInput value={form.title} onValueChange={(v) => setForm((s) => ({ ...s, title: v }))} placeholder="Paper Title" className="w-full" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>年份 *</label>
                <GlassInput value={form.year} onValueChange={(v) => setForm((s) => ({ ...s, year: v }))} placeholder="2026" className="w-full" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>类型</label>
                <div className="flex flex-wrap gap-1.5">
                  {(['conference', 'journal', 'preprint'] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setForm((s) => ({ ...s, type: t }))} className={`acad-badge cursor-pointer border ${form.type === t ? 'active' : ''}`}>
                      {typeLabel(t)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>作者</label>
              <GlassInput value={form.authors} onValueChange={(v) => setForm((s) => ({ ...s, authors: v }))} placeholder="Alice, Bob, Charlie" className="w-full" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>期刊 / 会议</label>
                <GlassInput value={form.venue} onValueChange={(v) => setForm((s) => ({ ...s, venue: v }))} placeholder="NeurIPS / TPAMI" className="w-full" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>标签（逗号分隔）</label>
                <GlassInput value={form.tags} onValueChange={(v) => setForm((s) => ({ ...s, tags: v }))} placeholder="Multimodal, Robustness" className="w-full" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>PDF 链接</label>
                <GlassInput value={form.pdf} onValueChange={(v) => setForm((s) => ({ ...s, pdf: v }))} placeholder="https://..." className="w-full" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>Code 链接</label>
                <GlassInput value={form.code} onValueChange={(v) => setForm((s) => ({ ...s, code: v }))} placeholder="https://..." className="w-full" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>DOI</label>
                <GlassInput value={form.doi} onValueChange={(v) => setForm((s) => ({ ...s, doi: v }))} placeholder="10.xxxx/..." className="w-full" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>BibTeX（选填）</label>
              <textarea
                value={form.bibtex}
                onChange={(e) => setForm((s) => ({ ...s, bibtex: e.target.value }))}
                rows={4}
                className="w-full resize-y rounded-xl border px-3.5 py-2 font-mono text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border-mid)', color: 'var(--color-body)' }}
              />
            </div>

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
