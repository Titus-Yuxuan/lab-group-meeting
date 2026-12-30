import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';
import { IconScholars } from '@/components/AcademicIcons';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';
import { useLiveMembers } from '@/lib/members';

const SEAL_TONES = ['#1E3246', '#2E5E88', '#2E7D32', '#A67C52'];

export function MembersPage() {
  const { isEn, prefix } = useApp();
  const { canViewFull } = useAuth();
  const { members, loading, error } = useLiveMembers();
  const [role, setRole] = useState('ALL');

  const roleTabs: GlassTabOption<string>[] = [
    { value: 'ALL', label: isEn ? 'All' : '全部成员' },
    { value: 'PI', label: isEn ? 'PI' : '负责人' },
    { value: 'PhD', label: isEn ? 'Ph.D.' : '博士' },
    { value: 'Master', label: isEn ? 'M.S.' : '硕士' },
    { value: 'Alumni', label: isEn ? 'Alumni' : '校友' },
  ];

  const filtered = useMemo(
    () =>
      members.filter((m) => {
        if (role === 'ALL') return true;
        if (role === 'Alumni') return m.status === 'alumni';
        return m.role === role && m.status !== 'alumni';
      }),
    [members, role],
  );

  return (
    <div className="space-y-6 pt-3">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div>
          <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
            {isEn ? `Scholars · ${members.length} Members` : `学术团队 · 共 ${members.length} 位成员`}
          </div>
          <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Group Members' : '课题组成员'}
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Click any scholar card to view their complete chronological report archive.'
              : '点击任意成员卡片，查看该成员的全部历史组会汇报归档。'}
          </p>
        </div>

        <GlassButton
          asChild
          size="sm"
          material="tinted"
          className="bg-[#1E3246] text-[#FCF9F2]"
          icon={<IconScholars className="h-3.5 w-3.5" />}
        >
          <Link to={`${prefix}/auth?tab=register`}>
            {isEn ? 'Join Us' : '加入我们'}
          </Link>
        </GlassButton>
      </header>

      <div>
        <GlassTabs
          options={roleTabs}
          value={role}
          onValueChange={setRole}
          size="md"
          aria-label={isEn ? 'Filter by role' : '按身份筛选'}
        />
      </div>

      {loading ? (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'Loading members...' : '正在加载成员列表...'}
        </div>
      ) : error ? (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-limit)' }}>
          {error}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((m, idx) => (
            <Link key={m.id} to={`${prefix}/members/${m.id}`} className="block no-underline">
              <div className="paper-card paper-card-hover flex h-full flex-col gap-4 p-6">
                <div className="flex items-center gap-4">
                  <div
                    className="font-editorial flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border text-base font-bold text-[#FCF9F2]"
                    style={{
                      backgroundColor: SEAL_TONES[idx % SEAL_TONES.length],
                      borderColor: '#A67C52',
                    }}
                  >
                    {(isEn ? m.name_en : m.name).slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-editorial text-[19px] font-bold" style={{ color: 'var(--color-main-title)' }}>
                        {isEn ? m.name_en : m.name}
                      </h3>
                      {m.year && (
                        <span className="font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                          {m.year}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[13px] font-semibold" style={{ color: 'var(--color-accent)' }}>
                      {isEn ? m.role_en : m.role_zh}
                    </div>
                  </div>
                </div>

                {(m.bio || m.bio_en) && (
                  <p className="flex-1 text-[14px] leading-[1.68]" style={{ color: 'var(--color-muted)' }}>
                    {isEn ? m.bio_en : m.bio}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--border-light)' }}>
                  <div className="flex flex-wrap gap-1.5">
                    {(isEn ? m.focus_en : m.focus).slice(0, 2).map((f) => (
                      <span key={f} className="acad-badge">{f}</span>
                    ))}
                  </div>
                  {canViewFull && (
                    <span className="acad-badge acad-badge-navy font-mono">
                      {isEn ? `${m.reportCount} reports` : `${m.reportCount} 份汇报`}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="paper-card p-12 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          {isEn ? 'No members in this category.' : '该分类下暂无成员记录。'}
        </div>
      )}
    </div>
  );
}
