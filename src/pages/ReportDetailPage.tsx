import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';
import { IconArrowLeft, IconExternal, IconGithub } from '@/components/AcademicIcons';
import { FilePreviewer } from '@/components/FilePreviewer';
import { config, reports } from '@/lib/data';
import { useApp } from '@/lib/app-context';

export function ReportDetailPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { isEn, prefix } = useApp();

  const report = reports.find((r) => r.slug === slug);
  const requestedFile = searchParams.get('file') || '';

  const pickInitialFile = () => {
    if (!report?.files?.length) return '';
    if (requestedFile) {
      const matched = report.files.find((f) => f.relPath === requestedFile || f.name === requestedFile);
      if (matched) return matched.relPath;
    }
    return report.files[0].relPath;
  };

  const [activeKey, setActiveKey] = useState(pickInitialFile);

  useEffect(() => {
    setActiveKey(pickInitialFile());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, report, requestedFile]);

  const siblingReports = report?.scheduleId
    ? reports.filter((r) => r.scheduleId === report.scheduleId && r.slug !== report.slug)
    : [];

  if (!report) {
    return (
      <div className="paper-sheet mx-auto max-w-xl p-12 text-center">
        <h1 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Report Not Found' : '未找到该份汇报'}
        </h1>
        <div className="mt-6">
          <GlassButton asChild icon={<IconArrowLeft className="h-4 w-4" />}>
            <Link to={`${prefix}/reports/`}>{isEn ? 'Back to Archive' : '返回汇报归档'}</Link>
          </GlassButton>
        </div>
      </div>
    );
  }

  const fileTabs: GlassTabOption<string>[] = report.files.map((f) => ({
    value: f.relPath,
    label: (
      <span className="inline-flex items-center gap-1.5">
        <span className="font-mono text-[10.5px] opacity-75">{f.ext.toUpperCase()}</span>
        <span>{f.name}</span>
      </span>
    ),
  }));

  const activeFile = report.files.find((f) => f.relPath === activeKey) || report.files[0];
  const repoDirUrl =
    !config.privateMode && !config.hideRepoLinks && config.repoUrl
      ? `${config.repoUrl.replace(/\/$/, '')}/tree/main/${report.relDir}`
      : '';

  return (
    <div className="space-y-5 pt-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <GlassButton asChild size="sm" icon={<IconArrowLeft className="h-3.5 w-3.5" />}>
          <Link to={`${prefix}/reports/`}>{isEn ? 'Back to Archive' : '返回归档'}</Link>
        </GlassButton>
        <span className="acad-badge acad-badge-ochre font-mono">{report.yearMonth}</span>
        {report.scheduleTitle && (
          <Link
            to={report.scheduleId ? `${prefix}/schedule?highlight=${encodeURIComponent(report.scheduleId)}` : `${prefix}/schedule`}
            className="acad-badge acad-badge-plum no-underline"
          >
            {isEn ? `Meeting: ${report.scheduleTitle}` : `关联组会：${report.scheduleTitle}`}
          </Link>
        )}
      </div>

      {/* Report Monograph Header */}
      <header className="paper-sheet p-7 sm:p-9">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="acad-badge acad-badge-navy font-mono">{report.date}</span>
          <Link
            to={`${prefix}/members/${report.speakerId}`}
            className="acad-badge no-underline font-semibold"
            style={{ color: 'var(--color-main-title)' }}
          >
            {isEn ? report.speaker_en : report.speaker}
          </Link>
          {report.tags.map((t) => (
            <span key={t} className="acad-badge">{t}</span>
          ))}
        </div>

        <h1
          className="font-editorial m-0 text-[clamp(1.6rem,3vw,2.25rem)] font-bold leading-snug"
          style={{ color: 'var(--color-main-title)' }}
        >
          {isEn ? report.title_en : report.title}
        </h1>
        <div className="accent-rule my-4" />

        {(report.summary || report.summary_en) && (
          <p className="font-editorial max-w-[780px] text-[15.5px] leading-[1.78]" style={{ color: 'var(--color-text)' }}>
            {isEn ? report.summary_en : report.summary}
          </p>
        )}

        {(report.links.length > 0 || repoDirUrl) && (
          <div className="mt-5 flex flex-wrap gap-2">
            {report.links.map((l) => (
              <GlassButton key={l.url} asChild size="sm" icon={<IconExternal className="h-3.5 w-3.5" />} iconPosition="end">
                <a href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label}
                </a>
              </GlassButton>
            ))}
            {repoDirUrl && (
              <GlassButton asChild size="sm" icon={<IconGithub className="h-3.5 w-3.5" />}>
                <a href={repoDirUrl} target="_blank" rel="noopener noreferrer">
                  {isEn ? 'View on GitHub' : '查看 GitHub 目录'}
                </a>
              </GlassButton>
            )}
          </div>
        )}
      </header>

      {/* Attachment Switcher (WebGL2 Lens) + Previewer */}
      {report.files.length > 0 ? (
        <div className="space-y-4">
          <div className="overflow-x-auto pb-1">
            <GlassTabs
              options={fileTabs}
              value={activeKey}
              onValueChange={setActiveKey}
              size="md"
              aria-label={isEn ? 'Select attachment' : '选择附件'}
            />
          </div>
          {activeFile && <FilePreviewer file={activeFile} />}
        </div>
      ) : (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'No attachment files in this folder.' : '该汇报目录暂无附件。'}
        </div>
      )}

      {siblingReports.length > 0 && (
        <section className="paper-card space-y-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial m-0 text-[16px] font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn
                ? `Other Reports in This Meeting (${siblingReports.length})`
                : `同场组会的其他汇报（${siblingReports.length} 份）`}
            </h2>
            <Link
              to={`${prefix}/schedule`}
              className="text-xs underline underline-offset-4"
              style={{ color: 'var(--color-muted)' }}
            >
              {isEn ? 'Back to Schedule' : '返回组会日程'}
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {siblingReports.map((sr) => (
              <Link
                key={sr.slug}
                to={`${prefix}/reports/${sr.slug}`}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 no-underline transition-colors hover:bg-[var(--bg-row-hover)]"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-mid)',
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-semibold" style={{ color: 'var(--color-main-title)' }}>
                    {isEn ? sr.title_en : sr.title}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px]" style={{ color: 'var(--color-muted)' }}>
                    <span>{isEn ? sr.speaker_en : sr.speaker}</span>
                    <span>·</span>
                    <span className="font-mono">{sr.fileCount} {isEn ? 'file(s)' : '个文档'}</span>
                  </div>
                </div>
                <span className="shrink-0 text-[12px] font-medium" style={{ color: 'var(--color-main-title)' }}>
                  {isEn ? 'View →' : '查看 →'}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
