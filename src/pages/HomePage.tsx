import React from 'react';
import { Link } from 'react-router-dom';
import { GlassButton, GlassCard } from '@/components/liquid-glass';
import {
  IconArchive,
  IconArrowRight,
  IconCalendar,
  IconJournal,
  IconLayers,
  IconMail,
  IconPin,
  IconPrism,
  IconScholars,
  IconShield,
  IconUpload,
} from '@/components/AcademicIcons';
import { config, members, publications, reportSummaries, schedule } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';

const EN_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function HomePage() {
  const { isEn, prefix } = useApp();
  const { canViewFull, canUpload } = useAuth();

  const recent = reportSummaries.slice(0, 5);
  const featured = recent[0] || null;
  const secondary = recent.slice(1);
  const upcoming = schedule
    .filter((s) => s.status === 'upcoming')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const areaIcons = [
    <IconLayers key="0" className="h-5 w-5" />,
    <IconShield key="1" className="h-5 w-5" />,
    <IconPrism key="2" className="h-5 w-5" />,
  ];

  const stats = [
    {
      value: publications.length,
      label: isEn ? 'Publications' : '科研成果',
      icon: <IconJournal className="h-4 w-4" />,
      to: `${prefix}/publications`,
      accent: 'var(--color-author)',
      public: true,
    },
    {
      value: members.length,
      label: isEn ? 'Scholars & Members' : '课题组成员',
      icon: <IconScholars className="h-4 w-4" />,
      to: `${prefix}/members/`,
      accent: 'var(--color-accent)',
      public: true,
    },
    {
      value: reportSummaries.length,
      label: isEn ? 'Archived Reports' : '已归档汇报',
      icon: <IconArchive className="h-4 w-4" />,
      to: `${prefix}/reports/`,
      accent: 'var(--color-h1)',
      public: false,
    },
    {
      value: upcoming.length,
      label: isEn ? 'Upcoming Sessions' : '待召开组会',
      icon: <IconCalendar className="h-4 w-4" />,
      to: `${prefix}/schedule`,
      accent: 'var(--color-innov)',
      public: false,
    },
  ];

  const visibleStats = canViewFull ? stats : stats.filter((s) => s.public);

  const fmtDate = (d: string) => {
    const [, m, day] = d.split('-');
    const idx = Math.max(0, Math.min(11, Number(m) - 1));
    return { month: isEn ? EN_MONTHS[idx] : `${m}月`, day };
  };

  return (
    <div className="space-y-12 pt-3">
      {/* Editorial Warm Ivory Hero + Floating WebGL2 Glass Stats */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="paper-sheet flex flex-col justify-center p-8 sm:p-11">
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <span className="acad-badge acad-badge-ochre">
              {isEn ? 'Academic Archive' : '学术归档'}
            </span>
            <span className="text-[13px] font-medium" style={{ color: 'var(--color-accent)' }}>
              {isEn ? config.affiliation.en : config.affiliation.zh}
            </span>
          </div>

          <h1
            className="font-editorial m-0 text-[clamp(2rem,4vw,3.1rem)] font-bold leading-[1.18] tracking-tight"
            style={{ color: 'var(--color-main-title)' }}
          >
            {isEn ? config.name.en : config.name.zh}
          </h1>
          <div className="accent-rule my-5" />

          <p className="font-editorial mb-8 max-w-[580px] text-[16px] leading-[1.82]" style={{ color: 'var(--color-text)' }}>
            {isEn ? config.description.en : config.description.zh}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {canViewFull ? (
              <>
                <GlassButton
                  asChild
                  size="lg"
                  material="tinted"
                  className="bg-[#1E3246] text-[#FCF9F2]"
                  icon={<IconArrowRight className="h-4 w-4" />}
                  iconPosition="end"
                >
                  <Link to={`${prefix}/reports/`}>
                    {isEn ? 'Browse Reports' : '浏览组会汇报'}
                  </Link>
                </GlassButton>
                {canUpload && (
                  <GlassButton asChild size="lg" icon={<IconUpload className="h-4 w-4" />}>
                    <Link to={`${prefix}/submit`}>
                      {isEn ? 'Submit Report' : '提交汇报'}
                    </Link>
                  </GlassButton>
                )}
                <GlassButton asChild size="lg" icon={<IconScholars className="h-4 w-4" />}>
                  <Link to={`${prefix}/members/`}>
                    {isEn ? 'Members' : '成员档案'}
                  </Link>
                </GlassButton>
              </>
            ) : (
              <>
                <GlassButton
                  asChild
                  size="lg"
                  material="tinted"
                  className="bg-[#1E3246] text-[#FCF9F2]"
                  icon={<IconShield className="h-4 w-4" />}
                >
                  <Link to={`${prefix}/auth`}>
                    {isEn ? 'Sign In / Register' : '登录 / 注册'}
                  </Link>
                </GlassButton>
                <GlassButton asChild size="lg" icon={<IconJournal className="h-4 w-4" />}>
                  <Link to={`${prefix}/publications`}>
                    {isEn ? 'Publications' : '科研成果'}
                  </Link>
                </GlassButton>
                <GlassButton asChild size="lg" icon={<IconScholars className="h-4 w-4" />}>
                  <Link to={`${prefix}/members/`}>
                    {isEn ? 'Members' : '课题组成员'}
                  </Link>
                </GlassButton>
              </>
            )}
          </div>
        </div>

        {/* Stat Cards: 2×2 for logged-in users; 2 full-width vertical cards for guests */}
        <div className={canViewFull ? 'grid grid-cols-2 gap-4' : 'flex flex-col gap-4'}>
          {visibleStats.map((s) => (
            <Link key={s.label} to={s.to} className="no-underline block flex-1">
              <GlassCard
                surface="frosted"
                tintAmount="tinted"
                className="h-full w-full transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div
                  className={
                    canViewFull
                      ? 'flex h-full flex-col justify-between p-5 sm:p-6'
                      : 'flex h-full items-center justify-between gap-4 p-6 sm:px-8'
                  }
                >
                  <div className={canViewFull ? 'flex flex-col justify-between h-full' : 'flex items-center gap-4'}>
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-mid)',
                        color: s.accent,
                      }}
                    >
                      {s.icon}
                    </div>
                    <div className={canViewFull ? 'mt-5' : ''}>
                      <div
                        className="font-editorial text-[34px] font-bold leading-none tabular-nums"
                        style={{ color: 'var(--color-main-title)' }}
                      >
                        {s.value}
                      </div>
                      <div className="mt-1.5 text-[13px] font-medium" style={{ color: 'var(--color-muted)' }}>
                        {s.label}
                      </div>
                    </div>
                  </div>
                  {!canViewFull && (
                    <IconArrowRight className="h-5 w-5 shrink-0" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
                  )}
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>
      </section>

      {/* Research Directions */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
          <div>
            <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
              {isEn ? 'Research Axes' : '研究脉络'}
            </div>
            <h2 className="font-editorial mt-1 text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Research Directions' : '主要研究方向'}
            </h2>
          </div>
          <Link
            to={`${prefix}/publications`}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold no-underline hover:underline"
            style={{ color: 'var(--color-h2)' }}
          >
            <span>{isEn ? 'View publications' : '查看学术成果'}</span>
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {config.researchAreas.map((area, idx) => (
            <div key={area.title.en} className="paper-card paper-card-hover p-6">
              <div className="mb-4 flex items-center justify-between">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-mid)',
                    color: 'var(--color-main-title)',
                  }}
                >
                  {areaIcons[idx % areaIcons.length]}
                </span>
                <span className="font-mono text-xs font-semibold" style={{ color: 'var(--color-accent)' }}>
                  § 0{idx + 1}
                </span>
              </div>
              <h3 className="font-editorial mb-2 text-[18px] font-bold" style={{ color: 'var(--color-h1)' }}>
                {isEn ? area.title.en : area.title.zh}
              </h3>
              <p className="text-[14px] leading-[1.68]" style={{ color: 'var(--color-muted)' }}>
                {isEn ? area.desc.en : area.desc.zh}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Latest Reports Spotlight (Logged-in only) */}
      {canViewFull ? (
      <>
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
          <div>
            <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
              {isEn ? 'Colloquium Archive' : '近期汇报'}
            </div>
            <h2 className="font-editorial mt-1 text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Latest Group Reports' : '最新组会汇报'}
            </h2>
          </div>
          <Link
            to={`${prefix}/reports/`}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold no-underline hover:underline"
            style={{ color: 'var(--color-h2)' }}
          >
            <span>{isEn ? 'Explore archive' : '进入完整归档'}</span>
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {featured ? (
          <div className="space-y-4">
            <Link to={`${prefix}/reports/${featured.slug}`} className="block no-underline">
              <div className="paper-sheet paper-card-hover p-7 sm:p-8">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="acad-badge acad-badge-ochre">
                      {isEn ? 'Latest Issue' : '最新一期'}
                    </span>
                    {featured.formats.map((f) => (
                      <span key={f} className="acad-badge acad-badge-navy font-mono">{f}</span>
                    ))}
                  </div>
                  <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                    {featured.date}
                  </span>
                </div>

                <h3 className="font-editorial mb-2.5 text-[22px] font-bold leading-snug" style={{ color: 'var(--color-main-title)' }}>
                  {isEn ? featured.title_en : featured.title}
                </h3>
                {(featured.summary || featured.summary_en) && (
                  <p className="font-editorial mb-5 max-w-[780px] text-[15px] leading-[1.75]" style={{ color: 'var(--color-text)' }}>
                    {isEn ? featured.summary_en : featured.summary}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-[#FCF9F2]"
                      style={{ backgroundColor: 'var(--color-main-title)' }}
                    >
                      {(isEn ? featured.speaker_en : featured.speaker).slice(0, 1)}
                    </span>
                    <span className="text-[13.5px] font-semibold" style={{ color: 'var(--color-text)' }}>
                      {isEn ? featured.speaker_en : featured.speaker}
                    </span>
                    {featured.tags.map((t) => (
                      <span key={t} className="acad-badge">{t}</span>
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[13.5px] font-semibold" style={{ color: 'var(--color-h2)' }}>
                    {isEn ? 'Open Preview' : '打开预览'}
                    <IconArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </Link>

            {secondary.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {secondary.map((r) => (
                  <Link key={r.slug} to={`${prefix}/reports/${r.slug}`} className="block no-underline">
                    <div className="paper-card paper-card-hover flex h-full flex-col p-6">
                      <div className="mb-2 flex items-center justify-between text-xs" style={{ color: 'var(--color-muted)' }}>
                        <span className="font-mono">{r.date}</span>
                        <span className="font-semibold" style={{ color: 'var(--color-text)' }}>
                          {isEn ? r.speaker_en : r.speaker}
                        </span>
                      </div>
                      <h4 className="font-editorial mb-2 text-[17px] font-bold leading-snug" style={{ color: 'var(--color-h1)' }}>
                        {isEn ? r.title_en : r.title}
                      </h4>
                      {(r.summary || r.summary_en) && (
                        <p className="mb-4 flex-1 text-[13.5px] leading-[1.65]" style={{ color: 'var(--color-muted)' }}>
                          {isEn ? r.summary_en : r.summary}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {r.formats.map((f) => (
                          <span key={f} className="acad-badge acad-badge-navy font-mono">{f}</span>
                        ))}
                        {r.tags.slice(0, 2).map((t) => (
                          <span key={t} className="acad-badge">{t}</span>
                        ))}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
            {isEn ? 'No reports archived yet.' : '暂无汇报记录。'}
          </div>
        )}
      </section>

      {/* Upcoming Schedule + Contact Strip */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
          <div>
            <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
              {isEn ? 'Upcoming' : '日程安排'}
            </div>
            <h2 className="font-editorial mt-1 text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Next Seminar Sessions' : '近期组会安排'}
            </h2>
          </div>
          <Link
            to={`${prefix}/schedule`}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold no-underline hover:underline"
            style={{ color: 'var(--color-h2)' }}
          >
            <span>{isEn ? 'Full schedule' : '完整日程表'}</span>
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {upcoming.length > 0 ? (
          <div className="space-y-3">
            {upcoming.map((s) => {
              const dt = fmtDate(s.date);
              return (
                <div key={s.id} className="paper-card flex flex-wrap items-center gap-5 px-6 py-4">
                  <div
                    className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-mid)',
                    }}
                  >
                    <span className="text-[10.5px] font-bold tracking-wider" style={{ color: 'var(--color-accent)' }}>
                      {dt.month}
                    </span>
                    <span className="font-editorial text-[22px] font-bold leading-none tabular-nums" style={{ color: 'var(--color-main-title)' }}>
                      {dt.day}
                    </span>
                  </div>
                  <div className="min-w-[200px] flex-1">
                    <div className="font-editorial text-[16.5px] font-bold" style={{ color: 'var(--color-main-title)' }}>
                      {isEn ? s.title_en : s.title}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-[13px]" style={{ color: 'var(--color-muted)' }}>
                      <span>{s.time}</span>
                      <span>·</span>
                      <span>{(isEn ? s.speakers_en : s.speakers).join(isEn ? ', ' : '、')}</span>
                      <span>·</span>
                      <span>{isEn ? s.location_en : s.location}</span>
                    </div>
                  </div>
                  <span className="acad-badge acad-badge-moss">
                    {isEn ? 'Upcoming' : '即将举行'}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="paper-card p-10 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
            {isEn ? 'No upcoming sessions scheduled.' : '当前暂无待召开组会。'}
          </div>
        )}

        {/* Academic Contact Ribbon */}
        <div
          className="paper-card mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2.5 px-6 py-4 text-[13px]"
          style={{ color: 'var(--color-muted)' }}
        >
          <span className="inline-flex items-center gap-2">
            <IconCalendar className="h-4 w-4" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
            {isEn ? config.meetingMeta.cadence.en : config.meetingMeta.cadence.zh}
          </span>
          <span className="inline-flex items-center gap-2">
            <IconPin className="h-4 w-4" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
            {isEn ? config.meetingMeta.venue.en : config.meetingMeta.venue.zh}
          </span>
          {config.contact?.email && (
            <span className="inline-flex items-center gap-2">
              <IconMail className="h-4 w-4" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
              {config.contact.email}
            </span>
          )}
        </div>
      </section>
      </>
      ) : (
      <section className="space-y-6">
        <div className="paper-sheet flex flex-col items-center gap-4 p-8 text-center sm:p-10">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-main-title)',
            }}
          >
            <IconShield className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Internal Reports & Schedule' : '内部组会汇报与近期安排'}
            </h2>
            <p className="mx-auto max-w-md text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              {isEn
                ? 'Sign in with an approved account to view meeting reports, slides, schedules, and internal resources.'
                : '登录已通过审核的账号后，即可查看最新组会汇报、幻灯片、近期日程与内部资源。'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <GlassButton
              asChild
              size="md"
              material="tinted"
              className="bg-[#1E3246] text-[#FCF9F2]"
            >
              <Link to={`${prefix}/auth`}>
                {isEn ? 'Sign In' : '去登录'}
              </Link>
            </GlassButton>
            <GlassButton asChild size="md">
              <Link to={`${prefix}/auth?tab=register`}>
                {isEn ? 'Register' : '注册申请'}
              </Link>
            </GlassButton>
          </div>
        </div>

        {/* Public Contact Ribbon (location + email only) */}
        <div
          className="paper-card flex flex-wrap items-center justify-center gap-x-8 gap-y-2.5 px-6 py-4 text-[13px]"
          style={{ color: 'var(--color-muted)' }}
        >
          <span className="inline-flex items-center gap-2">
            <IconPin className="h-4 w-4" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
            {isEn ? config.contact.location.en : config.contact.location.zh}
          </span>
          {config.contact?.email && (
            <span className="inline-flex items-center gap-2">
              <IconMail className="h-4 w-4" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
              {config.contact.email}
            </span>
          )}
        </div>
      </section>
      )}
    </div>
  );
}
