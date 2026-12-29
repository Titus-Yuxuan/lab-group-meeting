import React, { useMemo, useState } from 'react';
import {
  GlassButton,
  GlassTabs,
  type GlassTabOption,
} from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import { toast } from '@/components/liquid-glass/glass-toast';
import { IconCheck, IconCopy, IconExternal, IconSearch } from '@/components/AcademicIcons';
import { publications } from '@/lib/data';
import { useApp } from '@/lib/app-context';

export function PublicationsPage() {
  const { isEn } = useApp();
  const [keyword, setKeyword] = useState('');
  const [year, setYear] = useState('__all__');
  const [type, setType] = useState('all');
  const [copiedId, setCopiedId] = useState('');

  const years = useMemo(
    () => [...new Set(publications.map((p) => String(p.year)))].sort((a, b) => b.localeCompare(a)),
    [],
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
  }, [keyword, year, type]);

  const copyBib = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.add({
        title: isEn ? 'BibTeX Copied' : '已复制 BibTeX',
        description: isEn ? 'Ready to paste into your manuscript.' : '可直接粘贴至论文参考文献。',
      });
      setTimeout(() => setCopiedId((curr) => (curr === id ? '' : curr)), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-6 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
          {isEn ? `Bibliography · ${publications.length} Papers` : `学术成果 · 共 ${publications.length} 篇`}
        </div>
        <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Publications' : '科研成果与论文发表'}
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isEn
            ? 'Representative papers and preprints maintained in data/publications.json (example entries shown).'
            : '展示课题组代表性论文与预印本，支持一键复制 BibTeX（编辑 data/publications.json 即可更新）。'}
        </p>
      </header>

      <div className="paper-sheet space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <GlassInput
              value={keyword}
              onValueChange={setKeyword}
              placeholder={isEn ? 'Search title, author, venue...' : '搜索标题、作者或期刊/会议...'}
              leadingIcon={<IconSearch className="h-4 w-4" />}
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

      {filtered.length > 0 ? (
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
              <div className="mt-4 flex flex-wrap gap-2">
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
            </article>
          ))}
        </div>
      ) : (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'No publications match your filter.' : '未找到符合条件的论文记录。'}
        </div>
      )}
    </div>
  );
}
