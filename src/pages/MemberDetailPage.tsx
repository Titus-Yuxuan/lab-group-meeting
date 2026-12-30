import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { GlassButton } from '@/components/liquid-glass';
import { IconArrowLeft, IconArrowRight, IconExternal, IconFile, IconMail } from '@/components/AcademicIcons';
import { reportSummaries, type ScheduleItem } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useLiveContent } from '@/lib/content';
import { useLiveMembers } from '@/lib/members';

export function MemberDetailPage() {
  const { id } = useParams();
  const { isEn, prefix } = useApp();
  const { members, loading } = useLiveMembers();
  const { schedules } = useLiveContent();
  const member = members.find((m) => m.id === id);

  const hostedSchedules = useMemo(() => {
    if (!member) return [];
    const mId = member.id;
    const mName = member.name.trim().toLowerCase();
    const mNameEn = (member.name_en || '').trim().toLowerCase();

    return schedules
      .filter((s) => {
        const spIds = Array.isArray(s.speakerIds) ? s.speakerIds.filter(Boolean) : [];
        if (spIds.length > 0) {
          return spIds.includes(mId);
        }
        // Fallback for legacy schedules created before speakerIds binding existed
        const allNames = [...(s.speakers || []), ...(s.speakers_en || [])].map((n) => n.trim().toLowerCase());
        return Boolean((mName && allNames.includes(mName)) || (mNameEn && allNames.includes(mNameEn)));
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [member, schedules]);

  const uploadedFiles = useMemo(() => {
    if (!member) return [];
    const mId = member.id.toLowerCase();
    const mName = member.name.trim().toLowerCase();
    const mNameEn = (member.name_en || '').trim().toLowerCase();
    const mNameEnCompact = mNameEn.replace(/\s+/g, '');

    const memberReports = reportSummaries.filter((r) => {
      const rId = (r.speakerId || '').toLowerCase();
      const rSpeaker = (r.speaker || '').trim().toLowerCase();
      const rSpeakerEn = (r.speaker_en || '').trim().toLowerCase();
      return (
        (mId && rId === mId) ||
        (mName && (rSpeaker === mName || rSpeakerEn === mName)) ||
        (mNameEn &&
          (rSpeaker === mNameEn ||
            rSpeakerEn === mNameEn ||
            rSpeaker.replace(/\s+/g, '') === mNameEnCompact))
      );
    });

    const resolveSchedule = (r: (typeof reportSummaries)[number]): ScheduleItem | null => {
      if (r.scheduleId) {
        const byId = schedules.find((s) => s.id === r.scheduleId);
        if (byId) return byId;
      }
      const bySlug = schedules.find((s) => s.reportSlug && s.reportSlug === r.slug);
      if (bySlug) return bySlug;
      return schedules.find((s) => s.date === r.date) || null;
    };

    return memberReports
      .flatMap((r) => {
        const sch = resolveSchedule(r);
        return r.files.map((f) => ({
          key: `${r.slug}::${f.relPath}`,
          reportSlug: r.slug,
          reportDate: r.date,
          reportTitle: r.title,
          reportTitleEn: r.title_en,
          file: f,
          schedule: sch,
          fallbackScheduleTitle: r.scheduleTitle || '',
          fallbackScheduleId: r.scheduleId || '',
        }));
      })
      .sort((a, b) => b.reportDate.localeCompare(a.reportDate) || a.file.name.localeCompare(b.file.name));
  }, [member, schedules]);

  const typeLabel = (t: string) => {
    const zh: Record<string, string> = { paper: '文献精读', progress: '进展汇报', demo: '工具演示', guest: '学术交流' };
    const en: Record<string, string> = { paper: 'Paper Reading', progress: 'Progress', demo: 'Demo', guest: 'Seminar' };
    return (isEn ? en : zh)[t] || t;
  };

  if (loading) {
    return (
      <div className="paper-sheet mx-auto max-w-xl p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
        {isEn ? 'Loading member profile...' : '正在加载成员档案...'}
      </div>
    );
  }

  if (!member) {
    return (
      <div className="paper-sheet mx-auto max-w-xl p-12 text-center">
        <h1 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Member Not Found' : '未找到该成员'}
        </h1>
        <div className="mt-6">
          <GlassButton asChild icon={<IconArrowLeft className="h-4 w-4" />}>
            <Link to={`${prefix}/members/`}>{isEn ? 'Back to Members' : '返回成员列表'}</Link>
          </GlassButton>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pt-3">
      <GlassButton asChild size="sm" icon={<IconArrowLeft className="h-3.5 w-3.5" />}>
        <Link to={`${prefix}/members/`}>{isEn ? 'Back to Members' : '返回成员列表'}</Link>
      </GlassButton>

      <header className="paper-sheet flex flex-col gap-5 p-8 sm:flex-row sm:items-start">
        <div
          className="font-editorial flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 text-2xl font-bold text-[#FCF9F2]"
          style={{
            backgroundColor: '#1E3246',
            borderColor: '#A67C52',
          }}
        >
          {(isEn ? member.name_en : member.name).slice(0, 2)}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="font-editorial text-3xl font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? member.name_en : member.name}
          </h1>
          <div className="mt-1 text-sm font-semibold" style={{ color: 'var(--color-accent)' }}>
            {isEn ? member.role_en : member.role_zh}
            {member.year ? ` · ${member.year}` : ''}
          </div>
          {(member.bio || member.bio_en) && (
            <p className="font-editorial mt-3 text-[15px] leading-[1.75]" style={{ color: 'var(--color-text)' }}>
              {isEn ? member.bio_en : member.bio}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(isEn ? member.focus_en : member.focus).map((f) => (
              <span key={f} className="acad-badge">{f}</span>
            ))}
            {member.email && (
              <GlassButton asChild size="sm" icon={<IconMail className="h-3.5 w-3.5" />}>
                <a href={`mailto:${member.email}`}>{member.email}</a>
              </GlassButton>
            )}
            {member.homepage && (
              <GlassButton asChild size="sm" icon={<IconExternal className="h-3.5 w-3.5" />} iconPosition="end">
                <a href={member.homepage} target="_blank" rel="noopener noreferrer">
                  {isEn ? 'Homepage' : '个人主页'}
                </a>
              </GlassButton>
            )}
          </div>
        </div>
      </header>

      {/* Section 1: Hosted Group Meetings (newest first) */}
      <section>
        <div className="mb-4 border-b pb-2.5" style={{ borderColor: 'var(--border-light)' }}>
          <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? `Hosted Meetings (${hostedSchedules.length})` : `主讲组会（${hostedSchedules.length} 场）`}
          </h2>
        </div>

        {hostedSchedules.length > 0 ? (
          <div className="space-y-3">
            {hostedSchedules.map((s) => (
              <Link
                key={s.id}
                to={`${prefix}/schedule?highlight=${encodeURIComponent(s.id)}`}
                className="block no-underline"
              >
                <div className="paper-card paper-card-hover flex flex-wrap items-center gap-4 px-6 py-4">
                  <span className="min-w-[92px] font-mono text-xs tabular-nums" style={{ color: 'var(--color-muted)' }}>
                    {s.date}
                  </span>
                  <div className="min-w-[200px] flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`acad-badge ${s.status === 'upcoming' ? 'acad-badge-moss' : ''}`}>
                        {s.status === 'upcoming' ? (isEn ? 'Upcoming' : '即将举行') : isEn ? 'Completed' : '已结束'}
                      </span>
                      <span className="acad-badge acad-badge-plum">{typeLabel(s.type)}</span>
                    </div>
                    <div className="font-editorial text-[16px] font-bold" style={{ color: 'var(--color-h1)' }}>
                      {isEn ? s.title_en : s.title}
                    </div>
                    {(s.time || s.location) && (
                      <div className="flex flex-wrap gap-2 text-xs" style={{ color: 'var(--color-muted)' }}>
                        {s.time && <span>{s.time}</span>}
                        {s.time && s.location && <span>·</span>}
                        {s.location && <span>{isEn ? s.location_en : s.location}</span>}
                      </div>
                    )}
                  </div>
                  <IconArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="paper-card p-10 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
            {isEn ? 'No hosted meetings recorded yet.' : '暂未绑定该成员主讲的组会记录。'}
          </div>
        )}
      </section>

      {/* Section 2: Uploaded Files (below hosted meetings, each with linked meeting underneath) */}
      <section>
        <div className="mb-4 border-b pb-2.5" style={{ borderColor: 'var(--border-light)' }}>
          <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? `Uploaded Files (${uploadedFiles.length})` : `已上传文件（${uploadedFiles.length} 个）`}
          </h2>
        </div>

        {uploadedFiles.length > 0 ? (
          <div className="space-y-3">
            {uploadedFiles.map((item) => {
              const fileHref = `${prefix}/reports/${item.reportSlug}?file=${encodeURIComponent(item.file.relPath)}`;
              const scheduleId = item.schedule?.id || item.fallbackScheduleId;
              const scheduleLabel = item.schedule
                ? `${item.schedule.date} · ${isEn ? item.schedule.title_en : item.schedule.title}`
                : item.fallbackScheduleTitle;

              return (
                <div key={item.key} className="paper-card space-y-2 px-6 py-4">
                  <Link
                    to={fileHref}
                    className="flex flex-wrap items-center gap-3 no-underline transition-opacity hover:opacity-80"
                  >
                    <IconFile className="h-4 w-4 shrink-0" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
                    <span className="min-w-[180px] flex-1 truncate text-[15px] font-semibold" style={{ color: 'var(--color-h1)' }}>
                      {item.file.name}
                    </span>
                    <span className="acad-badge acad-badge-navy font-mono text-[10.5px]">
                      {item.file.ext.toUpperCase()}
                    </span>
                    <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--color-muted)' }}>
                      {item.file.sizeText}
                    </span>
                    <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--color-muted)' }}>
                      {item.reportDate}
                    </span>
                    <IconArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
                  </Link>

                  <div className="pl-7 text-[12.5px]" style={{ color: 'var(--color-muted)' }}>
                    {scheduleId && scheduleLabel ? (
                      <Link
                        to={`${prefix}/schedule?highlight=${encodeURIComponent(scheduleId)}`}
                        className="no-underline hover:underline underline-offset-4"
                        style={{ color: 'var(--color-accent)' }}
                      >
                        {isEn ? `Found in meeting: ${scheduleLabel} →` : `所在组会：${scheduleLabel} →`}
                      </Link>
                    ) : (
                      <span>{isEn ? 'Not linked to a specific meeting' : '所在组会：未关联组会'}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="paper-card p-10 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
            {isEn ? 'No files uploaded yet.' : '该成员暂未上传汇报文件。'}
          </div>
        )}
      </section>
    </div>
  );
}
