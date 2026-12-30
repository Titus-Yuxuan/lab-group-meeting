import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { config, reportSummaries, type MemberItem } from '@/lib/data';

export interface PublicMemberCard {
  id: string;
  name: string;
  name_en: string;
  role: string;
  role_zh: string;
  role_en: string;
  status: string;
  year: string;
  focus: string[];
  focus_en: string[];
  homepage: string;
  bio: string;
  bio_en: string;
}

interface LiveMembersContextValue {
  members: MemberItem[];
  loading: boolean;
  error: string;
  refreshMembers: () => Promise<void>;
}

const LiveMembersContext = createContext<LiveMembersContextValue | null>(null);

export function LiveMembersProvider({ children }: { children: React.ReactNode }) {
  const apiBase = (config.submission?.endpoint || '').trim().replace(/\/+$/, '');
  const [rawMembers, setRawMembers] = useState<PublicMemberCard[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(apiBase));
  const [error, setError] = useState<string>('');

  const refreshMembers = useCallback(async () => {
    if (!apiBase) {
      setRawMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${apiBase}/public/members`, { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        members?: PublicMemberCard[];
        error?: string;
      };
      if (!res.ok || !data.ok || !Array.isArray(data.members)) {
        throw new Error(data.error || '加载成员列表失败');
      }
      setRawMembers(data.members);
    } catch (err: any) {
      setError(err?.message || '无法连接成员数据服务');
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    refreshMembers();
  }, [refreshMembers]);

  // Enrich each live D1 member with linked reports from the archived index
  const members = useMemo<MemberItem[]>(() => {
    return rawMembers.map((m) => {
      const mId = m.id.toLowerCase();
      const mName = m.name.trim().toLowerCase();
      const mNameEn = (m.name_en || '').trim().toLowerCase();
      const mNameEnCompact = mNameEn.replace(/\s+/g, '');

      const linked = reportSummaries
        .filter((r) => {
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
        })
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((r) => ({
          slug: r.slug,
          date: r.date,
          title: r.title,
          title_en: r.title_en,
          tags: r.tags,
          formats: r.formats,
        }));

      return {
        id: m.id,
        name: m.name,
        name_en: m.name_en || m.name,
        role: m.role,
        role_zh: m.role_zh,
        role_en: m.role_en,
        status: m.status,
        year: m.year || '',
        focus: Array.isArray(m.focus) ? m.focus : [],
        focus_en: Array.isArray(m.focus_en) ? m.focus_en : [],
        email: '',
        homepage: m.homepage || '',
        github: '',
        bio: m.bio || '',
        bio_en: m.bio_en || m.bio || '',
        registered: true,
        reportCount: linked.length,
        latestDate: linked[0]?.date || null,
        reports: linked,
      };
    });
  }, [rawMembers]);

  return (
    <LiveMembersContext.Provider value={{ members, loading, error, refreshMembers }}>
      {children}
    </LiveMembersContext.Provider>
  );
}

export function useLiveMembers() {
  const ctx = useContext(LiveMembersContext);
  if (!ctx) throw new Error('useLiveMembers must be used inside LiveMembersProvider');
  return ctx;
}
