import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GlassButton } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { toast } from '@/components/liquid-glass/glass-toast';
import {
  IconArrowRight,
  IconCheck,
  IconFile,
  IconShield,
  IconUpload,
  IconX,
} from '@/components/AcademicIcons';
import { config } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';
import { todayBeijingStr, useLiveContent } from '@/lib/content';

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const PRESET_TAGS = ['文献精读', '实验进展', '基线复现', '工具演示', 'HTML报告', '专题讨论'];

interface SubmitResult {
  ok: boolean;
  mode?: 'pr' | 'direct';
  prNumber?: number;
  submissionId?: string;
  folder?: string;
  fileCount?: number;
  message?: string;
  error?: string;
}

export function SubmitPage() {
  const { isEn, prefix } = useApp();
  const { user, isMember, isAdmin, authHeaders } = useAuth();
  const { schedules } = useLiveContent();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const endpoint = config.submission?.endpoint?.trim() || '';
  const maxFileMB = config.submission?.maxFileMB ?? 25;
  const maxTotalMB = config.submission?.maxTotalMB ?? 25;
  const maxFileBytes = maxFileMB * 1024 * 1024;
  const maxTotalBytes = maxTotalMB * 1024 * 1024;
  const allowedExts = useMemo(
    () => new Set((config.allowedExtensions || []).map((e) => e.toLowerCase())),
    [],
  );

  const sortedSchedules = useMemo(
    () => [...schedules].sort((a, b) => b.date.localeCompare(a.date)),
    [schedules],
  );

  const submitDate = todayBeijingStr();
  const [scheduleId, setScheduleId] = useState(() => searchParams.get('schedule') || '');
  const lockedSpeaker = user?.name || '';
  const [customTitle, setCustomTitle] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [tags, setTags] = useState('');
  const [summary, setSummary] = useState('');
  const [links, setLinks] = useState('');
  const [passcode, setPasscode] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<SubmitResult | null>(null);

  const selectedSchedule = useMemo(
    () => sortedSchedules.find((s) => s.id === scheduleId) || null,
    [sortedSchedules, scheduleId],
  );
  const effectiveTitle = selectedSchedule ? selectedSchedule.title : customTitle;

  const initializedScheduleRef = useRef(false);
  useEffect(() => {
    const paramId = searchParams.get('schedule') || '';
    if (!paramId || sortedSchedules.length === 0 || initializedScheduleRef.current) return;
    const match = sortedSchedules.find((s) => s.id === paramId);
    if (match) {
      setScheduleId(match.id);
      initializedScheduleRef.current = true;
    }
  }, [searchParams, sortedSchedules]);

  const totalBytes = useMemo(() => files.reduce((sum, f) => sum + f.size, 0), [files]);
  const totalPct = Math.min(100, Math.round((totalBytes / maxTotalBytes) * 100));

  const addFiles = (incoming: FileList | File[]) => {
    setErrorMsg('');
    const next = [...files];
    for (const f of Array.from(incoming)) {
      const name = f.name;
      if (name === '.DS_Store' || name === 'Thumbs.db' || name.startsWith('~$')) continue;
      const dot = name.lastIndexOf('.');
      const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
      if (allowedExts.size > 0 && !allowedExts.has(ext)) {
        setErrorMsg(
          isEn ? `Unsupported file format: ${name}` : `不支持的文件格式：${name}`,
        );
        continue;
      }
      if (f.size > maxFileBytes) {
        setErrorMsg(
          isEn
            ? `File exceeds ${maxFileMB} MB limit: ${name}`
            : `单文件超过 ${maxFileMB} MB 上限：${name}`,
        );
        continue;
      }
      const dup = next.some((x) => x.name === f.name && x.size === f.size);
      if (!dup) next.push(f);
    }
    const newTotal = next.reduce((sum, f) => sum + f.size, 0);
    if (newTotal > maxTotalBytes) {
      setErrorMsg(
        isEn
          ? `Total size exceeds ${maxTotalMB} MB per submission.`
          : `本次上传总大小超过 ${maxTotalMB} MB 上限，请压缩或移除部分文件。`,
      );
      return;
    }
    setFiles(next);
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const togglePresetTag = (tag: string) => {
    const arr = tags
      .split(/[,，、;；]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (arr.includes(tag)) {
      setTags(arr.filter((t) => t !== tag).join('，'));
    } else {
      setTags([...arr, tag].join('，'));
    }
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResult(null);

    if (!endpoint) {
      setErrorMsg(
        isEn
          ? 'The upload service endpoint has not been configured yet. Please ask the admin to deploy worker/ and fill in submission.endpoint.'
          : '提交服务尚未部署配置：请管理员按 worker/README.md 部署 Cloudflare Worker，并在 site.config.mjs 中填入 endpoint（或 GitHub Variables 设置 SUBMIT_ENDPOINT）。',
      );
      return;
    }
    if (!lockedSpeaker.trim() || !effectiveTitle.trim()) {
      setErrorMsg(
        isEn
          ? 'Submitter account and report title are required.'
          : '请填写汇报标题并确认当前登录账号。',
      );
      return;
    }
    if (files.length === 0) {
      setErrorMsg(isEn ? 'Please attach at least one report file.' : '请至少上传一个汇报文件。');
      return;
    }
    if (!isMember && !passcode.trim()) {
      setErrorMsg(isEn ? 'Please sign in first.' : '请先登录已通过审核的课题组账号后再上传汇报。');
      return;
    }

    const form = new FormData();
    form.append('date', submitDate);
    form.append('speaker', lockedSpeaker.trim());
    if (scheduleId) {
      form.append('scheduleId', scheduleId);
    }
    form.append('title', effectiveTitle.trim());
    if (titleEn.trim()) form.append('title_en', titleEn.trim());
    if (tags.trim()) form.append('tags', tags.trim());
    if (summary.trim()) form.append('summary', summary.trim());
    if (links.trim()) form.append('links', links.trim());
    if (!isMember && passcode.trim()) form.append('passcode', passcode.trim());
    for (const f of files) form.append('files', f, f.name);

    setSubmitting(true);
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: authHeaders(), body: form });
      const data = (await res.json().catch(() => ({}))) as SubmitResult;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || (isEn ? 'Submission failed.' : '提交失败，请稍后重试。'));
        return;
      }
      setResult(data);
      setCustomTitle('');
      setTitleEn('');
      setTags('');
      setSummary('');
      setLinks('');
      setPasscode('');
      setFiles([]);
      toast.success(
        isEn ? 'Report Submitted' : '提交成功',
        { description: data.message },
      );
    } catch {
      setErrorMsg(
        isEn
          ? 'Network error. Please verify your connection and try again.'
          : '网络请求失败，请检查网络连接或稍后重试。',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isMember) {
    return (
      <div className="mx-auto max-w-[680px] space-y-6 pt-8">
        <div className="paper-sheet space-y-5 p-8 text-center sm:p-11">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-main-title)',
            }}
          >
            <IconShield className="h-7 w-7" />
          </div>
          <h1 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Member Sign In Required' : '请先登录课题组账号'}
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Guest mode allows online viewing only—uploads and downloads are restricted to approved lab members.'
              : '当前为游客模式，仅支持在线查看归档内容，不能下载或新增上传。请使用审核通过的绑定邮箱登录后继续。'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <GlassButton asChild material="tinted" size="md" className="bg-[#1E3246] text-[#FCF9F2]">
              <Link to={`${prefix}/auth?next=${encodeURIComponent(`${prefix}/submit`)}`}>
                {isEn ? 'Sign In' : '去登录'}
              </Link>
            </GlassButton>
            <GlassButton asChild size="md">
              <Link to={`${prefix}/auth?tab=register`}>
                {isEn ? 'Register Account' : '注册申请'}
              </Link>
            </GlassButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[920px] space-y-6 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
          {isEn ? 'Direct Submission' : '在线投稿'}
        </div>
        <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Submit Group Meeting Report' : '提交组会汇报'}
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isEn
            ? 'Upload HTML, PDF, PPTX, DOCX, or Markdown reports directly from this page. Reports are automatically filed under your account and can be linked to a specific group meeting.'
            : '在本页面直接填写信息并拖拽上传 HTML、PDF、PPTX、DOCX 或 Markdown 文件。汇报将默认归档至您本人名下，并可选择关联到具体的某一次组会。'}
        </p>
      </header>

      {/* Endpoint not configured notice */}
      {!endpoint && (
        <div
          className="rounded-xl border px-5 py-4 text-[13.5px] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-innov)',
            borderColor: 'var(--border-innov)',
            color: 'var(--color-text)',
          }}
        >
          <div className="mb-1 flex items-center gap-2 font-semibold" style={{ color: 'var(--color-innov)' }}>
            <IconShield className="h-4 w-4" />
            <span>{isEn ? 'Upload Endpoint Not Connected Yet' : '待启用在线上传通道'}</span>
          </div>
          <p className="m-0">
            {isEn
              ? 'The form UI is ready. To activate real uploads safely without exposing credentials in the browser, deploy the free Cloudflare Worker in worker/ and set SUBMIT_ENDPOINT (or submission.endpoint in site.config.mjs).'
              : '表单界面已就绪。为确保安全（不在前端暴露任何密钥），请管理员按 worker/README.md 花 2 分钟部署免费的 Cloudflare Worker 中转服务，并填入 site.config.mjs 的 submission.endpoint（或在部署变量中设置 SUBMIT_ENDPOINT）。'}
          </p>
        </div>
      )}

      {/* Success receipt */}
      {result && result.ok && (
        <div
          className="paper-sheet border-t-[3px] p-7"
          style={{ borderTopColor: 'var(--color-author)' }}
        >
          <div className="flex items-start gap-4">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-author)',
                borderColor: 'var(--border-author)',
                color: 'var(--color-author)',
              }}
            >
              <IconCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Submission Received' : '汇报已成功提交'}
              </h2>
              <p className="text-[14.5px]" style={{ color: 'var(--color-text)' }}>
                {result.message}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-xs">
                {result.prNumber !== undefined && (
                  <span className="acad-badge acad-badge-navy font-mono">#{result.prNumber}</span>
                )}
                <span className="acad-badge acad-badge-moss font-mono">
                  {result.fileCount} {isEn ? 'file(s)' : '个文件'}
                </span>
                {result.folder && (
                  <span className="acad-badge font-mono">{result.folder}</span>
                )}
              </div>
              <div className="pt-3">
                <GlassButton asChild size="sm" icon={<IconArrowRight className="h-3.5 w-3.5" />} iconPosition="end">
                  <Link to={`${prefix}/reports/`}>
                    {isEn ? 'Browse Reports Archive' : '查看汇报归档'}
                  </Link>
                </GlassButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Submission Form */}
      <form onSubmit={onSubmit} className="paper-sheet space-y-6 p-6 sm:p-9">
        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Associated Group Meeting (recommended)' : '关联组会（选择具体某一次组会）'}
          </span>
          <select
            value={scheduleId}
            onChange={(e) => setScheduleId(e.target.value)}
            className="h-10 w-full rounded-xl border px-3.5 text-sm outline-none transition-colors focus:border-[var(--color-h2)]"
            style={{
              backgroundColor: 'var(--bg-paper)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-text)',
            }}
          >
            <option value="">
              {isEn ? '— Do not link to a specific meeting —' : '（不关联特定组会）'}
            </option>
            {sortedSchedules.map((s) => {
              const label = isEn ? s.title_en : s.title;
              const statusTag = s.status === 'upcoming' ? (isEn ? 'Upcoming' : '即将举行') : (isEn ? 'Completed' : '已结束');
              return (
                <option key={s.id} value={s.id}>
                  {`${s.date} · ${label} [${statusTag}]`}
                </option>
              );
            })}
          </select>
          <p className="m-0 text-[11.5px]" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'When linked, the report title is locked to that meeting’s title and will appear inside its “View Report” section after merge.'
              : '选择后汇报标题将自动锁定为该日程名称；审核合并后，文档会出现在该次组会的「查看汇报」中。'}
          </p>
        </label>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Submission Date (today, locked)' : '提交日期（默认当天，不可修改）'}
            </span>
            <input
              type="date"
              value={submitDate}
              readOnly
              disabled
              aria-readonly="true"
              className="h-10 w-full cursor-not-allowed rounded-xl border px-3.5 font-mono text-sm font-medium opacity-85 outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-mid)',
                color: 'var(--color-main-title)',
              }}
            />
            <p className="m-0 text-[11.5px]" style={{ color: 'var(--color-muted)' }}>
              {isEn
                ? 'Automatically set to today (Beijing Time) and cannot be modified.'
                : '默认当天（北京时间），不可修改（服务端同步校验）。'}
            </p>
          </label>

          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Submitter (locked to your account)' : '提交人（默认本人，不可修改）'}
            </span>
            <input
              type="text"
              value={lockedSpeaker}
              readOnly
              disabled
              aria-readonly="true"
              className="h-10 w-full cursor-not-allowed rounded-xl border px-3.5 text-sm font-medium opacity-85 outline-none"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-mid)',
                color: 'var(--color-main-title)',
              }}
            />
            <p className="m-0 text-[11.5px]" style={{ color: 'var(--color-muted)' }}>
              {isEn
                ? 'Automatically archived under your signed-in account and cannot be modified.'
                : '默认归档至您本人名下，不可修改（服务端同步校验）。'}
            </p>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
              {selectedSchedule
                ? isEn
                  ? 'Report Title (locked to meeting)'
                  : '汇报标题（已锁定为日程名称，不可修改）'
                : isEn
                  ? 'Report Title *'
                  : '汇报标题 *'}
            </span>
            {selectedSchedule ? (
              <>
                <input
                  type="text"
                  value={selectedSchedule.title}
                  readOnly
                  disabled
                  aria-readonly="true"
                  className="h-10 w-full cursor-not-allowed rounded-xl border px-3.5 text-sm font-medium opacity-85 outline-none"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-mid)',
                    color: 'var(--color-main-title)',
                  }}
                />
                <p className="m-0 text-[11.5px]" style={{ color: 'var(--color-muted)' }}>
                  {isEn
                    ? 'Locked to the selected meeting title. Choose “Do not link” to enter a custom title.'
                    : '已关联组会，必须与日程名称一致；如需自定义请先选择「不关联特定组会」。'}
                </p>
              </>
            ) : (
              <GlassInput
                value={customTitle}
                onValueChange={setCustomTitle}
                placeholder={isEn ? 'e.g. Multimodal Retrieval Notes' : '例如：多模态检索文献精读'}
                clearable
                className="w-full"
              />
            )}
          </label>

          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'English Title (optional)' : '英文标题（选填）'}
            </span>
            <GlassInput
              value={titleEn}
              onValueChange={setTitleEn}
              placeholder="Optional English Title"
              clearable
              className="w-full"
            />
          </label>
        </div>

        <div className="space-y-2">
          <span className="block text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Tags (optional)' : '主题标签（选填，逗号分隔或点选）'}
          </span>
          <GlassInput
            value={tags}
            onValueChange={setTags}
            placeholder={isEn ? 'e.g. Paper Reading, HTML' : '例如：文献精读，HTML报告'}
            clearable
            className="w-full"
          />
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {PRESET_TAGS.map((tag) => {
              const selected = tags
                .split(/[,，、;；]/)
                .map((s) => s.trim())
                .includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => togglePresetTag(tag)}
                  className={`acad-badge ${selected ? 'active' : ''}`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Brief Summary (optional)' : '内容摘要（选填）'}
          </span>
          <textarea
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder={isEn ? 'One or two sentences summarizing this report...' : '用一两句话概括本次汇报主要内容或讨论结论...'}
            className="w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed outline-none transition-colors focus:border-[var(--color-h2)]"
            style={{
              backgroundColor: 'var(--bg-paper)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-text)',
            }}
          />
        </label>

        {/* Drag and Drop File Upload */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Report Files *' : '上传汇报文件 *'}
            </span>
            <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
              {formatSize(totalBytes)} / {maxTotalMB} MB
            </span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className="cursor-pointer rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all"
            style={{
              backgroundColor: dragging ? 'var(--bg-row-hover)' : 'var(--bg-subtle)',
              borderColor: dragging ? 'var(--color-accent)' : 'var(--border-mid)',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".html,.htm,.pdf,.pptx,.ppt,.docx,.doc,.md,.png,.jpg,.jpeg,.webp,.svg,.gif,.txt,.csv,.json,.ipynb,.zip"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div
              className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-paper)',
                borderColor: 'var(--border-mid)',
                color: 'var(--color-main-title)',
              }}
            >
              <IconUpload className="h-5 w-5" />
            </div>
            <div className="font-editorial text-[16px] font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Drop files here or click to choose' : '点击选择文件，或将报告直接拖入此处'}
            </div>
            <p className="mt-1.5 text-xs" style={{ color: 'var(--color-muted)' }}>
              {isEn
                ? `Supports HTML, PDF, PPTX, DOCX, MD, images, ZIP (max ${maxTotalMB} MB total per web submission)`
                : `支持 HTML、PDF、PPTX、DOCX、MD、图片、ZIP 等格式（网页单次总大小上限 ${maxTotalMB} MB）`}
            </p>
          </div>

          {files.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-light)' }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${totalPct}%`,
                    backgroundColor: totalPct > 85 ? 'var(--color-innov)' : 'var(--color-main-title)',
                  }}
                />
              </div>
              {files.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                  style={{
                    backgroundColor: 'var(--bg-paper)',
                    borderColor: 'var(--border-light)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <IconFile className="h-4 w-4 shrink-0" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
                    <span className="truncate text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                      {f.name}
                    </span>
                    <span className="font-mono text-xs shrink-0" style={{ color: 'var(--color-muted)' }}>
                      {formatSize(f.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={isEn ? 'Remove file' : '移除文件'}
                    onClick={() => removeFile(idx)}
                    className="rounded-lg p-1 transition-colors hover:bg-[var(--bg-row-hover)]"
                    style={{ color: 'var(--color-muted)' }}
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Reference Links (optional, one URL per line)' : '参考链接 / 大文件网盘地址（选填，每行一个）'}
          </span>
          <textarea
            rows={2}
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            placeholder="https://..."
            className="w-full resize-y rounded-xl border px-3.5 py-2 font-mono text-xs leading-relaxed outline-none transition-colors focus:border-[var(--color-h2)]"
            style={{
              backgroundColor: 'var(--bg-paper)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-text)',
            }}
          />
        </label>

        {/* Authenticated member badge + Submit */}
        <div
          className="flex flex-col gap-4 border-t pt-5 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: 'var(--border-light)' }}
        >
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-muted)' }}>
            <IconCheck className="h-4 w-4" />
            <span>
              {isEn
                ? isAdmin
                  ? `Signed in as ${user?.name} (Admin) — published directly without review.`
                  : `Signed in as ${user?.name} (${user?.email}) — published after admin review.`
                : isAdmin
                  ? `已认证管理员：${user?.name}（${user?.email}），提交后免审核直接上线。`
                  : `已认证成员：${user?.name}（${user?.email}），提交后等待管理员审核上线。`}
            </span>
          </div>

          <GlassButton
            type="submit"
            size="lg"
            material="tinted"
            disabled={submitting}
            className="bg-[#1E3246] text-[#FCF9F2] shrink-0"
            icon={<IconUpload className="h-4 w-4" />}
          >
            {submitting
              ? isEn
                ? 'Uploading...'
                : '正在提交...'
              : isEn
                ? 'Submit Report'
                : '提交汇报'}
          </GlassButton>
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
      </form>

      <div className="text-center text-xs" style={{ color: 'var(--color-muted)' }}>
        <Link
          to={`${prefix}/guide/`}
          className="underline underline-offset-4 hover:text-[var(--color-main-title)]"
        >
          {isEn ? 'View upload guide & FAQ' : '查看上传说明与常见问题'}
        </Link>
      </div>
    </div>
  );
}
