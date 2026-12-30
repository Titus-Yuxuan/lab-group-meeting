import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { config, type PublicationItem, type ScheduleItem } from '@/lib/data';

export function computeScheduleStatus(date: string, time?: string): 'upcoming' | 'completed' {
  // Always evaluate against Beijing Time (UTC+8)
  const cst = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const today = `${cst.getUTCFullYear()}-${String(cst.getUTCMonth() + 1).padStart(2, '0')}-${String(cst.getUTCDate()).padStart(2, '0')}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'upcoming';
  if (date < today) return 'completed';
  if (date > today) return 'upcoming';
  const range = String(time || '').match(/(\d{1,2})[:：](\d{2})\s*[-–—~～至到]\s*(\d{1,2})[:：](\d{2})/);
  if (range) {
    const endH = Number(range[3]);
    const endM = Number(range[4]);
    if (Number.isFinite(endH) && Number.isFinite(endM) && endH <= 24 && endM < 60) {
      const nowMin = cst.getUTCHours() * 60 + cst.getUTCMinutes();
      return nowMin >= endH * 60 + endM ? 'completed' : 'upcoming';
    }
  }
  return 'upcoming';
}

export function todayBeijingStr(): string {
  const cst = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return `${cst.getUTCFullYear()}-${String(cst.getUTCMonth() + 1).padStart(2, '0')}-${String(cst.getUTCDate()).padStart(2, '0')}`;
}

export interface LiveResourceItem {
  id: string;
  category: string;
  category_en: string;
  title: string;
  title_en: string;
  desc: string;
  desc_en: string;
  url: string;
  internal: boolean;
  sortOrder: number;
  createdBy?: string;
  createdByUserId?: string;
}

export interface LiveScheduleItem extends ScheduleItem {
  createdBy?: string;
  createdByUserId?: string;
}

export interface LivePublicationItem extends PublicationItem {
  createdBy?: string;
  createdByUserId?: string;
}

interface LiveContentContextValue {
  apiBase: string;
  schedules: LiveScheduleItem[];
  publications: LivePublicationItem[];
  resources: LiveResourceItem[];
  loading: boolean;
  refreshSchedules: () => Promise<void>;
  refreshPublications: () => Promise<void>;
  refreshResources: () => Promise<void>;
}

const LiveContentContext = createContext<LiveContentContextValue | null>(null);

export function LiveContentProvider({ children }: { children: React.ReactNode }) {
  const apiBase = (config.submission?.endpoint || '').trim().replace(/\/+$/, '');
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [publications, setPublications] = useState<PublicationItem[]>([]);
  const [resources, setResources] = useState<LiveResourceItem[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(apiBase));

  const refreshSchedules = useCallback(async () => {
    if (!apiBase) return;
    const res = await fetch(`${apiBase}/public/schedules`, { cache: 'no-store' });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; schedules?: ScheduleItem[] };
    if (res.ok && data.ok && Array.isArray(data.schedules)) {
      setSchedules(
        data.schedules.map((s) => ({
          ...s,
          status: computeScheduleStatus(s.date, s.time),
        })),
      );
    }
  }, [apiBase]);

  const refreshPublications = useCallback(async () => {
    if (!apiBase) return;
    const res = await fetch(`${apiBase}/public/publications`, { cache: 'no-store' });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; publications?: PublicationItem[] };
    if (res.ok && data.ok && Array.isArray(data.publications)) {
      setPublications(data.publications);
    }
  }, [apiBase]);

  const refreshResources = useCallback(async () => {
    if (!apiBase) return;
    const res = await fetch(`${apiBase}/public/resources`, { cache: 'no-store' });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; resources?: LiveResourceItem[] };
    if (res.ok && data.ok && Array.isArray(data.resources)) {
      setResources(data.resources);
    }
  }, [apiBase]);

  useEffect(() => {
    if (!apiBase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.allSettled([refreshSchedules(), refreshPublications(), refreshResources()]).finally(() =>
      setLoading(false),
    );
  }, [apiBase, refreshSchedules, refreshPublications, refreshResources]);

  return (
    <LiveContentContext.Provider
      value={{
        apiBase,
        schedules,
        publications,
        resources,
        loading,
        refreshSchedules,
        refreshPublications,
        refreshResources,
      }}
    >
      {children}
    </LiveContentContext.Provider>
  );
}

export function useLiveContent() {
  const ctx = useContext(LiveContentContext);
  if (!ctx) throw new Error('useLiveContent must be used inside LiveContentProvider');
  return ctx;
}
