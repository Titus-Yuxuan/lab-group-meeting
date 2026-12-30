import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { IconArchive, IconCalendar, IconJournal, IconScholars, IconSearch } from '@/components/AcademicIcons';
import { reportSummaries } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';
import { useLiveMembers } from '@/lib/members';
import { useLiveContent } from '@/lib/content';

interface SearchEntry {
  id: string;
  group: string;
  title: string;
  sub: string;
  to: string;
  icon: React.ReactNode;
}

export function SearchDialog() {
  const { isEn, prefix, searchOpen, setSearchOpen } = useApp();
  const { canViewFull } = useAuth();
  const { members } = useLiveMembers();
  const { schedules: schedule, publications } = useLiveContent();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const allEntries = useMemo<SearchEntry[]>(() => {
    const list: SearchEntry[] = [];
    if (canViewFull) {
      for (const r of reportSummaries) {
        list.push({
          id: `r-${r.slug}`,
          group: isEn ? 'Reports' : '汇报',
          title: isEn ? r.title_en : r.title,
          sub: `${r.date} · ${isEn ? r.speaker_en : r.speaker} · ${r.formats.join(', ')}`,
          to: `${prefix}/reports/${r.slug}`,
          icon: <IconArchive className="h-4 w-4" />,
        });
      }
    }
    for (const m of members) {
      list.push({
        id: `m-${m.id}`,
        group: isEn ? 'Members' : '成员',
        title: isEn ? m.name_en : m.name,
        sub: `${isEn ? m.role_en : m.role_zh} · ${(isEn ? m.focus_en : m.focus).join(' / ')}`,
        to: canViewFull ? `${prefix}/members/${m.id}` : `${prefix}/members/`,
        icon: <IconScholars className="h-4 w-4" />,
      });
    }
    for (const p of publications) {
      list.push({
        id: `p-${p.id}`,
        group: isEn ? 'Papers' : '成果',
        title: p.title,
        sub: `${p.year} · ${p.authors}`,
        to: `${prefix}/publications`,
        icon: <IconJournal className="h-4 w-4" />,
      });
    }
    if (canViewFull) {
      for (const s of schedule) {
        list.push({
          id: `s-${s.id}`,
          group: isEn ? 'Schedule' : '日程',
          title: isEn ? s.title_en : s.title,
          sub: `${s.date} ${s.time} · ${(isEn ? s.speakers_en : s.speakers).join(', ')}`,
          to: `${prefix}/schedule`,
          icon: <IconCalendar className="h-4 w-4" />,
        });
      }
    }
    return list;
  }, [isEn, prefix, canViewFull, members, publications, schedule]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allEntries.slice(0, 8);
    return allEntries
      .filter((e) => `${e.title} ${e.sub} ${e.group}`.toLowerCase().includes(q))
      .slice(0, 12);
  }, [allEntries, query]);

  const openEntry = (to: string) => {
    setSearchOpen(false);
    setQuery('');
    navigate(to);
  };

  return (
    <GlassDialog open={searchOpen} onOpenChange={setSearchOpen}>
      <GlassDialogContent className="max-w-[620px] w-[calc(100vw-2rem)]">
        <GlassDialogTitle className="font-editorial text-lg font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Search Archive' : '全站检索'}
        </GlassDialogTitle>

        <div className="mt-3">
          <GlassInput
            value={query}
            onValueChange={setQuery}
            placeholder={isEn ? 'Search reports, scholars, papers, schedule...' : '搜索汇报标题、成员、论文或组会日程...'}
            start={<IconSearch className="h-4 w-4" />}
            clearable
            className="w-full"
          />
        </div>

        <div className="mt-3 max-h-[340px] space-y-1.5 overflow-x-hidden overflow-y-auto overscroll-x-none pr-1 touch-pan-y">
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openEntry(item.to)}
              className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition-colors hover:border-[var(--border-mid)] hover:bg-[var(--bg-row-hover)]"
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-light)',
                  color: 'var(--color-main-title)',
                }}
              >
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                  {item.title}
                </span>
                <span className="block truncate text-xs" style={{ color: 'var(--color-muted)' }}>
                  {item.sub}
                </span>
              </span>
              <span className="acad-badge">{item.group}</span>
            </button>
          ))}
          {results.length === 0 && (
            <div className="py-10 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
              {isEn ? 'No matching results found.' : '未找到匹配结果，请换个关键词试试。'}
            </div>
          )}
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}
