import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { GlassButton } from '@/components/liquid-glass';
import { IconArrowLeft, IconArrowRight, IconExternal, IconMail } from '@/components/AcademicIcons';
import { useApp } from '@/lib/app-context';
import { useLiveMembers } from '@/lib/members';

export function MemberDetailPage() {
  const { id } = useParams();
  const { isEn, prefix } = useApp();
  const { members, loading } = useLiveMembers();
  const member = members.find((m) => m.id === id);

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
    <div className="space-y-6 pt-3">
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

      <section>
        <div className="mb-4 border-b pb-2.5" style={{ borderColor: 'var(--border-light)' }}>
          <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? `Report History (${member.reportCount})` : `个人汇报归档（${member.reportCount} 份）`}
          </h2>
        </div>

        {member.reports.length > 0 ? (
          <div className="space-y-3">
            {member.reports.map((r) => (
              <Link key={r.slug} to={`${prefix}/reports/${r.slug}`} className="block no-underline">
                <div className="paper-card paper-card-hover flex flex-wrap items-center gap-4 px-6 py-4">
                  <span className="font-mono text-xs min-w-[92px]" style={{ color: 'var(--color-muted)' }}>
                    {r.date}
                  </span>
                  <span className="font-editorial min-w-[200px] flex-1 text-[16px] font-bold" style={{ color: 'var(--color-h1)' }}>
                    {isEn ? r.title_en : r.title}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {r.formats.map((f) => (
                      <span key={f} className="acad-badge acad-badge-navy font-mono">{f}</span>
                    ))}
                  </div>
                  <IconArrowRight className="h-4 w-4" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="paper-card p-10 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
            {isEn ? 'No reports submitted yet.' : '该成员暂未提交组会汇报。'}
          </div>
        )}
      </section>
    </div>
  );
}
