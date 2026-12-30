import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { toast } from '@/components/liquid-glass/glass-toast';
import { IconArrowRight, IconUpload, IconX } from '@/components/AcademicIcons';
import { reportSummaries, type ScheduleItem } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';
import { useLiveContent, type LiveScheduleItem } from '@/lib/content';
import { useLiveMembers } from '@/lib/members';

interface ScheduleForm {
  date: string;
  time: string;
  location: string;
  title: string;
  title_en: string;
  speakerIds: string[];
  extraSpeakers: string;
  type: 'paper' | 'progress' | 'demo' | 'guest';
  status: 'upcoming' | 'completed';
  reportSlug: string;
  notes: string;
}

const emptyForm = (): ScheduleForm => ({
  date: new Date().toISOString().slice(0, 10),
  time: '14:00 - 15:30',
  location: '',
  title: '',
  title_en: '',
  speakerIds: [],
  extraSpeakers: '',
  type: 'progress',
  status: 'upcoming',
  reportSlug: '',
  notes: '',
});

export function SchedulePage() {
  const { isEn, prefix } = useApp();
  const { user, isLabMember, isAdmin, authHeaders } = useAuth();
  const { apiBase, schedules, loading, refreshSchedules } = useLiveContent();
  const { members } = useLiveMembers();
  const [searchParams] = useSearchParams();

  const canCreate = isLabMember || isAdmin;
  const canMutate = (item: LiveScheduleItem) =>
    isAdmin || Boolean(isLabMember && user?.id && item.createdByUserId && item.createdByUserId === user.id);
  const writeHeaders = () => ({ 'Content-Type': 'application/json', ...authHeaders() });

  const [status, setStatus] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [highlightedId, setHighlightedId] = useState<string>('');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);
  const [form, setForm] = useState<ScheduleForm>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Support /schedule?highlight=<id> deep-link: show all tabs, scroll to card, highlight briefly
  useEffect(() => {
    const targetId = searchParams.get('highlight') || '';
    if (!targetId || loading) return;
    const exists = schedules.some((s) => s.id === targetId);
    if (!exists) return;
    setStatus('all');
    setHighlightedId(targetId);
    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`sch-card-${targetId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    const clearTimer = window.setTimeout(() => {
      setHighlightedId((prev) => (prev === targetId ? '' : prev));
    }, 3600);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [searchParams, loading, schedules]);

  const tabs: GlassTabOption<'all' | 'upcoming' | 'completed'>[] = [
    { value: 'all', label: isEn ? `All (${schedules.length})` : `全部 (${schedules.length})` },
    { value: 'upcoming', label: isEn ? 'Upcoming' : '即将举行' },
    { value: 'completed', label: isEn ? 'Completed' : '已结束' },
  ];

  const getLinkedReports = useMemo(() => {
    return (s: ScheduleItem) => {
      const byScheduleId = reportSummaries.filter((r) => r.scheduleId && r.scheduleId === s.id);
      const seen = new Set(byScheduleId.map((r) => r.slug));
      const matched = [...byScheduleId];

      // Also include explicit reportSlug if set and not already added
      if (s.reportSlug) {
        const bySlug = reportSummaries.find((r) => r.slug === s.reportSlug && !seen.has(r.slug));
        if (bySlug) {
          seen.add(bySlug.slug);
          matched.push(bySlug);
        }
      }

      // Fall back to reports matching the same meeting date (for legacy archived reports without scheduleId)
      for (const r of reportSummaries) {
        if (r.date === s.date && !seen.has(r.slug) && !r.scheduleId) {
          seen.add(r.slug);
          matched.push(r);
        }
      }

      return matched;
    };
  }, []);

  const typeLabel = (t: string) => {
    const zh: Record<string, string> = { paper: '文献精读', progress: '进展汇报', demo: '工具演示', guest: '学术交流' };
    const en: Record<string, string> = { paper: 'Paper Reading', progress: 'Progress', demo: 'Demo', guest: 'Seminar' };
    return (isEn ? en : zh)[t] || t;
  };

  const filtered = useMemo(
    () =>
      [...schedules]
        .filter((s) => status === 'all' || s.status === status)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [schedules, status],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError('');
    setModalMode('create');
  };

  const openEdit = (item: ScheduleItem) => {
    setEditing(item);
    const existingIds = Array.isArray(item.speakerIds) ? item.speakerIds.filter(Boolean) : [];
    const matchedIds: string[] = [];
    const matchedNames = new Set<string>();

    if (existingIds.length > 0) {
      for (const id of existingIds) {
        matchedIds.push(id);
        const m = members.find((x) => x.id === id);
        if (m) {
          matchedNames.add(m.name.trim().toLowerCase());
          matchedNames.add((m.name_en || '').trim().toLowerCase());
        }
      }
    } else {
      // Legacy schedule without speakerIds: pre-check matching lab members by exact name
      for (const sp of item.speakers) {
        const key = sp.trim().toLowerCase();
        const m = members.find(
          (x) =>
            x.name.trim().toLowerCase() === key ||
            (x.name_en || '').trim().toLowerCase() === key,
        );
        if (m && !matchedIds.includes(m.id)) {
          matchedIds.push(m.id);
          matchedNames.add(m.name.trim().toLowerCase());
          matchedNames.add((m.name_en || '').trim().toLowerCase());
        }
      }
    }

    const extras = item.speakers
      .map((s) => s.trim())
      .filter((s) => s && !matchedNames.has(s.toLowerCase()));

    setForm({
      date: item.date,
      time: item.time,
      location: item.location,
      title: item.title,
      title_en: item.title_en === item.title ? '' : item.title_en,
      speakerIds: matchedIds,
      extraSpeakers: extras.join('，'),
      type: (['paper', 'progress', 'demo', 'guest'].includes(item.type) ? item.type : 'progress') as ScheduleForm['type'],
      status: item.status === 'completed' ? 'completed' : 'upcoming',
      reportSlug: item.reportSlug || '',
      notes: item.notes,
    });
    setFormError('');
    setModalMode('edit');
  };

  const toggleMemberSpeaker = (memberId: string) => {
    setForm((s) => ({
      ...s,
      speakerIds: s.speakerIds.includes(memberId)
        ? s.speakerIds.filter((id) => id !== memberId)
        : [...s.speakerIds, memberId],
    }));
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setFormError('日期格式应为 YYYY-MM-DD。');
      return;
    }
    if (!form.title.trim()) {
      setFormError('请填写组会主题。');
      return;
    }

    const selectedMembers = form.speakerIds
      .map((id) => members.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
    const extras = form.extraSpeakers
      .split(/[,，、;；]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const speakers = [...selectedMembers.map((m) => m.name), ...extras];
    const speakers_en = [...selectedMembers.map((m) => m.name_en || m.name), ...extras];

    const payload = {
      date: form.date,
      time: form.time,
      location: form.location,
      title: form.title,
      title_en: form.title_en,
      speakers,
      speakers_en,
      speakerIds: form.speakerIds,
      type: form.type,
      status: form.status,
      reportSlug: form.reportSlug,
      notes: form.notes,
    };

    setSaving(true);
    try {
      const url =
        modalMode === 'create'
          ? `${apiBase}/schedules`
          : `${apiBase}/schedules/${encodeURIComponent(editing!.id)}`;
      const res = await fetch(url, {
        method: modalMode === 'create' ? 'POST' : 'PATCH',
        headers: writeHeaders(),
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFormError(data.error || '保存失败，请重试。');
        return;
      }
      toast.success(modalMode === 'create' ? '已新增日程' : '已更新日程');
      setModalMode(null);
      await refreshSchedules();
    } catch {
      setFormError('网络请求失败，请重试。');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (item: ScheduleItem) => {
    if (!window.confirm(`确定删除日程「${item.title}」？`)) return;
    const res = await fetch(`${apiBase}/schedules/${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
      headers: writeHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      toast.error(data.error || '删除失败');
      return;
    }
    toast.success('已删除日程');
    await refreshSchedules();
  };

  return (
    <div className="space-y-6 pt-3">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div>
          <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
            {isEn ? 'Seminar Calendar' : '组会排期'}
          </div>
          <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Group Meeting Schedule' : '组会日程与排班表'}
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Live schedule stored in D1. Lab members can add sessions and edit/delete their own; admins manage all.'
              : '实时读取 D1 数据库的组会日程。课题组成员可新增并管理自己创建的日程，管理员可管理全部。'}
          </p>
        </div>

        {canCreate && (
          <GlassButton
            size="sm"
            material="tinted"
            className="bg-[#1E3246] text-[#FCF9F2]"
            onClick={openCreate}
          >
            {isEn ? '+ Add Session' : '+ 新增日程'}
          </GlassButton>
        )}
      </header>

      <div>
        <GlassTabs
          options={tabs}
          value={status}
          onValueChange={setStatus}
          size="md"
          aria-label={isEn ? 'Filter schedule' : '筛选日程'}
        />
      </div>

      {loading ? (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'Loading schedule...' : '正在加载日程...'}
        </div>
      ) : filtered.length > 0 ? (
        <div className="space-y-3.5">
          {filtered.map((item) => {
            const [y, m, d] = item.date.split('-');
            const linked = getLinkedReports(item);
            const submitHref = `${prefix}/submit?schedule=${encodeURIComponent(item.id)}`;
            const isHighlighted = highlightedId === item.id;
            return (
              <div
                key={item.id}
                id={`sch-card-${item.id}`}
                className="paper-card space-y-3.5 px-6 py-5 transition-all duration-300"
                style={
                  isHighlighted
                    ? {
                        borderColor: 'var(--color-accent)',
                        boxShadow: '0 0 0 2px color-mix(in srgb, var(--color-accent) 45%, transparent), 0 12px 30px rgba(24, 22, 19, 0.12)',
                      }
                    : undefined
                }
              >
                <div className="flex flex-wrap items-center gap-6">
                  <div
                    className="w-[82px] shrink-0 rounded-xl border py-2.5 text-center"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-mid)',
                    }}
                  >
                    <div className="font-mono text-[10.5px]" style={{ color: 'var(--color-muted)' }}>
                      {y}/{m}
                    </div>
                    <div className="font-editorial text-[26px] font-bold leading-none tabular-nums" style={{ color: 'var(--color-main-title)' }}>
                      {d}
                    </div>
                    {item.time && (
                      <div className="mt-1 font-mono text-[10px]" style={{ color: 'var(--color-muted)' }}>
                        {item.time.split('-')[0].trim()}
                      </div>
                    )}
                  </div>

                  <div className="min-w-[220px] flex-1">
                    <div className="mb-1.5 flex flex-wrap gap-1.5">
                      <span className={`acad-badge ${item.status === 'upcoming' ? 'acad-badge-moss' : ''}`}>
                        {item.status === 'upcoming' ? (isEn ? 'Upcoming' : '即将举行') : isEn ? 'Completed' : '已结束'}
                      </span>
                      <span className="acad-badge acad-badge-plum">{typeLabel(item.type)}</span>
                      {linked.length > 0 && (
                        <span className="acad-badge acad-badge-navy font-mono">
                          {isEn ? `${linked.length} report(s)` : `已传 ${linked.length} 份`}
                        </span>
                      )}
                    </div>
                    <h3 className="font-editorial text-[18px] font-bold" style={{ color: 'var(--color-main-title)' }}>
                      {isEn ? item.title_en : item.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-2 text-[13px]" style={{ color: 'var(--color-muted)' }}>
                      <span>{(isEn ? item.speakers_en : item.speakers).join(isEn ? ', ' : '、')}</span>
                      {item.time && (
                        <>
                          <span>·</span>
                          <span>{item.time}</span>
                        </>
                      )}
                      {item.location && (
                        <>
                          <span>·</span>
                          <span>{isEn ? item.location_en : item.location}</span>
                        </>
                      )}
                    </div>
                    {(item.notes || item.notes_en) && (
                      <p className="mt-2 text-[13px]" style={{ color: 'var(--color-muted)' }}>
                        {isEn ? item.notes_en : item.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {linked.length === 1 && (
                      <GlassButton
                        asChild
                        size="sm"
                        material="tinted"
                        className="bg-[#1E3246] text-[#FCF9F2]"
                        icon={<IconArrowRight className="h-3.5 w-3.5" />}
                        iconPosition="end"
                      >
                        <Link to={`${prefix}/reports/${linked[0].slug}`}>
                          {isEn ? 'View Report' : '查看汇报'}
                        </Link>
                      </GlassButton>
                    )}

                    {isLabMember && (
                      <GlassButton asChild size="sm" icon={<IconUpload className="h-3.5 w-3.5" />}>
                        <Link to={submitHref}>
                          {isEn
                            ? linked.length > 0 ? 'Add Report' : 'Submit'
                            : linked.length > 0 ? '上传至此组会' : '去提交'}
                        </Link>
                      </GlassButton>
                    )}

                    {canMutate(item) && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="acad-badge acad-badge-navy cursor-pointer"
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          className="acad-badge acad-badge-crimson cursor-pointer"
                        >
                          删除
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {linked.length > 1 && (
                  <div
                    className="space-y-2 border-t pt-3"
                    style={{ borderColor: 'var(--border-light)' }}
                  >
                    <div className="text-[12px] font-semibold" style={{ color: 'var(--color-muted)' }}>
                      {isEn
                        ? `Uploaded reports for this session (${linked.length})`
                        : `本次组会已上传汇报（${linked.length} 份）`}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {linked.map((r) => (
                        <Link
                          key={r.slug}
                          to={`${prefix}/reports/${r.slug}`}
                          className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 no-underline transition-colors hover:bg-[var(--bg-row-hover)]"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-mid)',
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13.5px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
                              {isEn ? r.title_en : r.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px]" style={{ color: 'var(--color-muted)' }}>
                              <span>{isEn ? r.speaker_en : r.speaker}</span>
                              <span>·</span>
                              <span className="font-mono">{r.fileCount} {isEn ? 'file(s)' : '个文档'}</span>
                              {r.formats.slice(0, 3).map((fmt) => (
                                <span key={fmt} className="acad-badge font-mono text-[10px]">
                                  {fmt}
                                </span>
                              ))}
                            </div>
                          </div>
                          <span className="shrink-0 text-[12px] font-medium" style={{ color: 'var(--color-main-title)' }}>
                            {isEn ? 'View →' : '查看 →'}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'No sessions in this category.' : '当前分类下暂无日程。'}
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
            className="paper-sheet max-h-[calc(100vh-3rem)] w-full max-w-xl space-y-4 overflow-x-hidden overflow-y-auto overscroll-x-none p-6 sm:p-8 touch-pan-y"
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
              <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
                {modalMode === 'create' ? '新增组会日程' : '编辑组会日程'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)} className="cursor-pointer rounded-full p-1 hover:bg-black/5">
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>日期 *</label>
                <GlassInput type="date" value={form.date} onValueChange={(v) => setForm((s) => ({ ...s, date: v }))} className="w-full" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>时间段</label>
                <GlassInput value={form.time} onValueChange={(v) => setForm((s) => ({ ...s, time: v }))} placeholder="14:00 - 15:30" className="w-full" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>组会主题 *</label>
              <GlassInput value={form.title} onValueChange={(v) => setForm((s) => ({ ...s, title: v }))} placeholder="如：多模态推理阶段汇报" className="w-full" />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>
                主讲人（从课题组成员勾选，按成员 ID 精确绑定）
              </label>
              {members.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => {
                    const checked = form.speakerIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMemberSpeaker(m.id)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#1E3246] bg-[#1E3246] text-[#FCF9F2]'
                            : 'border-[var(--border-mid)] bg-[var(--bg-paper)] text-[var(--color-text)] hover:bg-[var(--bg-row-hover)]'
                        }`}
                      >
                        <span
                          className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm border text-[10px] leading-none"
                          style={{
                            borderColor: checked ? '#FCF9F2' : 'var(--border-mid)',
                          }}
                        >
                          {checked ? '✓' : ''}
                        </span>
                        <span>{isEn ? m.name_en : m.name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  暂无已加载的课题组成员
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>其他 / 外部主讲人（选填，逗号分隔）</label>
                <GlassInput value={form.extraSpeakers} onValueChange={(v) => setForm((s) => ({ ...s, extraSpeakers: v }))} placeholder="如校外嘉宾姓名" className="w-full" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>地点 / 会议方式</label>
                <GlassInput value={form.location} onValueChange={(v) => setForm((s) => ({ ...s, location: v }))} placeholder="如：信息楼 402 / 线上" className="w-full" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>类型</label>
                <div className="flex flex-wrap gap-1.5">
                  {(['progress', 'paper', 'demo', 'guest'] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setForm((s) => ({ ...s, type: t }))} className={`acad-badge cursor-pointer border ${form.type === t ? 'active' : ''}`}>
                      {typeLabel(t)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>状态</label>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setForm((s) => ({ ...s, status: 'upcoming' }))} className={`acad-badge cursor-pointer border ${form.status === 'upcoming' ? 'active' : ''}`}>
                    即将举行
                  </button>
                  <button type="button" onClick={() => setForm((s) => ({ ...s, status: 'completed' }))} className={`acad-badge cursor-pointer border ${form.status === 'completed' ? 'active' : ''}`}>
                    已结束
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>备注（选填）</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
                rows={2}
                className="w-full resize-y rounded-xl border px-3.5 py-2 text-sm outline-none"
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
