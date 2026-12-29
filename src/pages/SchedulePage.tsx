import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';
import { IconArrowRight, IconUpload } from '@/components/AcademicIcons';
import { reportSummaries, schedule } from '@/lib/data';
import { useApp } from '@/lib/app-context';

export function SchedulePage() {
  const { isEn, prefix } = useApp();
  const [status, setStatus] = useState<'all' | 'upcoming' | 'completed'>('all');

  const tabs: GlassTabOption<'all' | 'upcoming' | 'completed'>[] = [
    { value: 'all', label: isEn ? `All (${schedule.length})` : `全部 (${schedule.length})` },
    { value: 'upcoming', label: isEn ? 'Upcoming' : '即将举行' },
    { value: 'completed', label: isEn ? 'Completed' : '已结束' },
  ];

  const reportByDate = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of reportSummaries) {
      if (!map.has(r.date)) map.set(r.date, r.slug);
    }
    return map;
  }, []);

  const resolveSlug = (s: (typeof schedule)[number]) => {
    if (s.reportSlug && reportSummaries.some((r) => r.slug === s.reportSlug)) return s.reportSlug;
    return reportByDate.get(s.date) || null;
  };

  const typeLabel = (t: string) => {
    const zh: Record<string, string> = { paper: '文献精读', progress: '进展汇报', demo: '工具演示', guest: '学术交流' };
    const en: Record<string, string> = { paper: 'Paper Reading', progress: 'Progress', demo: 'Demo', guest: 'Seminar' };
    return (isEn ? en : zh)[t] || t;
  };

  const filtered = useMemo(
    () =>
      [...schedule]
        .filter((s) => status === 'all' || s.status === status)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [status],
  );

  return (
    <div className="space-y-6 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
          {isEn ? 'Seminar Calendar' : '组会排期'}
        </div>
        <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Group Meeting Schedule' : '组会日程与排班表'}
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isEn
            ? 'Upcoming sessions and archived meetings linked directly to reports. Edit data/schedule.json to update.'
            : '查看待召开组会安排与历史记录，已归档场次可一键跳转至预览页。编辑 data/schedule.json 即可维护。'}
        </p>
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

      {filtered.length > 0 ? (
        <div className="space-y-3.5">
          {filtered.map((item) => {
            const [y, m, d] = item.date.split('-');
            const slug = resolveSlug(item);
            return (
              <div key={item.id} className="paper-card flex flex-wrap items-center gap-6 px-6 py-5">
                <div
                  className="w-[82px] shrink-0 rounded-xl border py-2.5 text-center"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-mid)',
                  }}
                >
                  <div className="font-mono text-[10.5px] font-semibold" style={{ color: 'var(--color-accent)' }}>
                    {y}/{m}
                  </div>
                  <div className="font-editorial text-[26px] font-bold leading-tight tabular-nums" style={{ color: 'var(--color-main-title)' }}>
                    {d}
                  </div>
                  <div className="font-mono text-[10.5px]" style={{ color: 'var(--color-muted)' }}>
                    {item.time.split(' ')[0]}
                  </div>
                </div>

                <div className="min-w-[220px] flex-1">
                  <div className="mb-1.5 flex flex-wrap gap-1.5">
                    <span className={`acad-badge ${item.status === 'upcoming' ? 'acad-badge-moss' : ''}`}>
                      {item.status === 'upcoming' ? (isEn ? 'Upcoming' : '即将举行') : isEn ? 'Completed' : '已结束'}
                    </span>
                    <span className="acad-badge acad-badge-plum">{typeLabel(item.type)}</span>
                  </div>
                  <h3 className="font-editorial text-[18px] font-bold" style={{ color: 'var(--color-main-title)' }}>
                    {isEn ? item.title_en : item.title}
                  </h3>
                  <div className="mt-1 flex flex-wrap gap-2 text-[13px]" style={{ color: 'var(--color-muted)' }}>
                    <span>{(isEn ? item.speakers_en : item.speakers).join(isEn ? ', ' : '、')}</span>
                    <span>·</span>
                    <span>{item.time}</span>
                    <span>·</span>
                    <span>{isEn ? item.location_en : item.location}</span>
                  </div>
                  {(item.notes || item.notes_en) && (
                    <p className="mt-2 text-[13.5px]" style={{ color: 'var(--color-muted)' }}>
                      {isEn ? item.notes_en : item.notes}
                    </p>
                  )}
                </div>

                <div className="shrink-0">
                  {slug ? (
                    <GlassButton
                      asChild
                      size="sm"
                      material="tinted"
                      className="bg-[#1E3246] text-[#FCF9F2]"
                      icon={<IconArrowRight className="h-3.5 w-3.5" />}
                      iconPosition="end"
                    >
                      <Link to={`${prefix}/reports/${slug}`}>
                        {isEn ? 'View Report' : '查看汇报'}
                      </Link>
                    </GlassButton>
                  ) : item.status === 'upcoming' ? (
                    <GlassButton asChild size="sm" icon={<IconUpload className="h-3.5 w-3.5" />}>
                      <Link to={`${prefix}/submit`}>{isEn ? 'Submit' : '去提交'}</Link>
                    </GlassButton>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'No schedule records match this filter.' : '当前筛选下暂无日程记录。'}
        </div>
      )}
    </div>
  );
}
