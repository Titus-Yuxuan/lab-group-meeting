import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GlassButton,
  GlassTabs,
  type GlassTabOption,
} from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { IconArrowRight, IconFile, IconSearch, IconUpload, IconX } from '@/components/AcademicIcons';
import { facets, reportSummaries } from '@/lib/data';
import { useApp } from '@/lib/app-context';

export function ReportsPage() {
  const { isEn, prefix } = useApp();

  const [keyword, setKeyword] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('__all__');
  const [selectedSpeaker, setSelectedSpeaker] = useState<string>('__all__');
  const [selectedFormat, setSelectedFormat] = useState<string>('ALL');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const formatOptions: GlassTabOption<string>[] = [
    { value: 'ALL', label: isEn ? 'All' : '全部格式' },
    ...facets.formats.map((f) => ({ value: f, label: f })),
  ];

  const viewOptions: GlassTabOption<'grid' | 'list'>[] = [
    { value: 'grid', label: isEn ? 'Cards' : '卡片' },
    { value: 'list', label: isEn ? 'List' : '列表' },
  ];

  const monthOptions = [
    { value: '__all__', label: isEn ? 'All Months' : '全部月份' },
    ...facets.yearMonths.map((ym) => ({ value: ym, label: ym })),
  ];

  const speakerOptions = [
    { value: '__all__', label: isEn ? 'All Speakers' : '全部汇报人' },
    ...facets.speakers.map((s) => ({ value: s.id, label: isEn ? s.name_en : s.name })),
  ];

  const hasFilters = Boolean(
    keyword.trim() ||
      selectedMonth !== '__all__' ||
      selectedSpeaker !== '__all__' ||
      selectedFormat !== 'ALL' ||
      selectedTag,
  );

  const reset = () => {
    setKeyword('');
    setSelectedMonth('__all__');
    setSelectedSpeaker('__all__');
    setSelectedFormat('ALL');
    setSelectedTag('');
  };

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return reportSummaries.filter((r) => {
      if (selectedMonth !== '__all__' && r.yearMonth !== selectedMonth) return false;
      if (selectedSpeaker !== '__all__' && r.speakerId !== selectedSpeaker) return false;
      if (selectedFormat !== 'ALL' && !r.formats.includes(selectedFormat)) return false;
      if (selectedTag && !r.tags.includes(selectedTag)) return false;
      if (q) {
        const hay = [
          r.title,
          r.title_en,
          r.speaker,
          r.speaker_en,
          r.summary,
          r.summary_en,
          r.date,
          ...r.tags,
          ...r.files.map((f) => f.name),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [keyword, selectedMonth, selectedSpeaker, selectedFormat, selectedTag]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof reportSummaries>();
    for (const r of filtered) {
      if (!map.has(r.yearMonth)) map.set(r.yearMonth, []);
      map.get(r.yearMonth)!.push(r);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  return (
    <div className="space-y-6 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
          {isEn ? `Archive · ${reportSummaries.length} Issues` : `组会文库 · 共 ${reportSummaries.length} 份归档`}
        </div>
        <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Meeting Reports Archive' : '组会汇报归档'}
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isEn
            ? 'Filter archived presentations by month, speaker, file format, tag, or keyword with inline preview and original downloads.'
            : '按月份、汇报人、文件格式、标签或关键词筛选检索全部历史汇报，支持多格式站内预览与原文件下载。'}
        </p>
      </header>

      {/* Filter Panel with genuine WebGL2 controls */}
      <div className="paper-sheet space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <GlassInput
              value={keyword}
              onValueChange={setKeyword}
              placeholder={isEn ? 'Search title, speaker, filename, tag...' : '搜索标题、汇报人、文件名或标签...'}
              leadingIcon={<IconSearch className="h-4 w-4" />}
              clearable
              className="w-full"
            />
          </div>

          <GlassSelect
            label={isEn ? 'Month' : '月份'}
            options={monthOptions}
            value={selectedMonth}
            onValueChange={(v) => setSelectedMonth(v || '__all__')}
            className="w-[168px]"
          />

          <GlassSelect
            label={isEn ? 'Speaker' : '汇报人'}
            options={speakerOptions}
            value={selectedSpeaker}
            onValueChange={(v) => setSelectedSpeaker(v || '__all__')}
            className="w-[172px]"
          />

          {hasFilters && (
            <GlassButton size="md" icon={<IconX className="h-3.5 w-3.5" />} onClick={reset}>
              {isEn ? 'Reset' : '重置'}
            </GlassButton>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <GlassTabs
            options={formatOptions}
            value={selectedFormat}
            onValueChange={setSelectedFormat}
            size="sm"
            aria-label={isEn ? 'Filter by format' : '按格式筛选'}
          />

          <GlassTabs
            options={viewOptions}
            value={viewMode}
            onValueChange={setViewMode}
            size="sm"
            aria-label={isEn ? 'View mode' : '视图模式'}
          />
        </div>

        {facets.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t pt-3" style={{ borderColor: 'var(--border-light)' }}>
            <button
              type="button"
              onClick={() => setSelectedTag('')}
              className={`acad-badge ${selectedTag === '' ? 'active' : ''}`}
            >
              {isEn ? 'All Tags' : '全部标签'}
            </button>
            {facets.tags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedTag(selectedTag === t ? '' : t)}
                className={`acad-badge ${selectedTag === t ? 'active' : ''}`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]" style={{ color: 'var(--color-muted)' }}>
        <span>{isEn ? `Showing ${filtered.length} report(s)` : `共找到 ${filtered.length} 份汇报`}</span>
        <Link
          to={`${prefix}/submit`}
          className="inline-flex items-center gap-1.5 font-semibold no-underline hover:underline"
          style={{ color: 'var(--color-h2)' }}
        >
          <IconUpload className="h-3.5 w-3.5" />
          <span>{isEn ? 'Submit new report' : '提交新汇报'}</span>
        </Link>
      </div>

      {/* Grouped Archive */}
      {grouped.length > 0 ? (
        <div className="space-y-8">
          {grouped.map(([ym, items]) => (
            <section key={ym}>
              <div className="mb-3 flex items-center gap-2.5">
                <span className="font-mono text-[15px] font-bold" style={{ color: 'var(--color-main-title)' }}>
                  {ym}
                </span>
                <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-mid)' }} />
                <span className="acad-badge acad-badge-ochre font-mono">{items.length}</span>
              </div>

              <div className={viewMode === 'grid' ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'space-y-3'}>
                {items.map((r) => (
                  <Link key={r.slug} to={`${prefix}/reports/${r.slug}`} className="block no-underline">
                    <div
                      className={
                        viewMode === 'grid'
                          ? 'paper-card paper-card-hover flex h-full flex-col justify-between p-6'
                          : 'paper-card paper-card-hover flex flex-wrap items-center justify-between gap-4 px-6 py-4'
                      }
                    >
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex items-center gap-2 text-xs" style={{ color: 'var(--color-muted)' }}>
                          <span className="font-mono">{r.date}</span>
                          <span>·</span>
                          <span className="font-semibold" style={{ color: 'var(--color-text)' }}>
                            {isEn ? r.speaker_en : r.speaker}
                          </span>
                        </div>
                        <h3 className="font-editorial mb-1.5 text-[17.5px] font-bold leading-snug" style={{ color: 'var(--color-h1)' }}>
                          {isEn ? r.title_en : r.title}
                        </h3>
                        {viewMode === 'grid' && (r.summary || r.summary_en) && (
                          <p className="mb-4 text-[13.5px] leading-[1.65]" style={{ color: 'var(--color-muted)' }}>
                            {isEn ? r.summary_en : r.summary}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {r.formats.map((f) => (
                            <span key={f} className="acad-badge acad-badge-navy font-mono">{f}</span>
                          ))}
                          {r.tags.map((t) => (
                            <span key={t} className="acad-badge">{t}</span>
                          ))}
                        </div>
                      </div>

                      <div className={viewMode === 'grid' ? 'mt-4 flex items-center justify-between border-t pt-3 text-xs' : 'flex shrink-0 items-center gap-4 text-xs'} style={{ borderColor: 'var(--border-light)' }}>
                        <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--color-muted)' }}>
                          <IconFile className="h-3.5 w-3.5" />
                          {isEn ? `${r.fileCount} file(s)` : `${r.fileCount} 个文件`}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--color-h2)' }}>
                          {isEn ? 'Preview' : '预览'}
                          <IconArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="paper-card p-14 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'No matching reports found. Try resetting filters.' : '未找到符合条件的汇报，请尝试调整筛选条件。'}
        </div>
      )}
    </div>
  );
}
