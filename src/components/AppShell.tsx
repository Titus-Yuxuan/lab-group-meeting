import React, { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassTabs,
  GlassBadge,
  type GlassTabOption,
} from '@/components/liquid-glass';
import { GlassTabBar, type GlassTabBarItem } from '@/components/liquid-glass/glass-tab-bar';
import { WarmAcademicBackdrop } from '@/components/WarmAcademicBackdrop';
import { LabSeal } from '@/components/LabSeal';
import { SearchDialog } from '@/components/SearchDialog';
import {
  IconArchive,
  IconCalendar,
  IconGithub,
  IconHome,
  IconMail,
  IconMenu,
  IconMoon,
  IconPin,
  IconScholars,
  IconSearch,
  IconSun,
  IconX,
} from '@/components/AcademicIcons';
import { config } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';

type NavKey = 'home' | 'reports' | 'members' | 'schedule' | 'publications' | 'resources' | 'submit' | 'admin';
type MobileTabKey = 'home' | 'reports' | 'members' | 'schedule' | 'more';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { isEn, prefix, theme, toggleTheme, toggleLocale, setSearchOpen } = useApp();
  const { user, isMember, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeKey = useMemo<NavKey>(() => {
    const p = location.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
    if (p.startsWith('/reports')) return 'reports';
    if (p.startsWith('/members')) return 'members';
    if (p.startsWith('/schedule')) return 'schedule';
    if (p.startsWith('/publications')) return 'publications';
    if (p.startsWith('/resources')) return 'resources';
    if (p.startsWith('/submit') || p.startsWith('/guide')) return 'submit';
    if (p.startsWith('/admin')) return 'admin';
    return 'home';
  }, [location.pathname]);

  const routeMap: Record<NavKey, string> = {
    home: `${prefix}/`,
    reports: `${prefix}/reports/`,
    members: `${prefix}/members/`,
    schedule: `${prefix}/schedule`,
    publications: `${prefix}/publications`,
    resources: `${prefix}/resources`,
    submit: `${prefix}/submit`,
    admin: `${prefix}/admin`,
  };

  const navOptions = useMemo<GlassTabOption<NavKey>[]>(() => {
    const items: GlassTabOption<NavKey>[] = [
      { value: 'home', label: isEn ? 'Home' : '首页' },
      { value: 'reports', label: isEn ? 'Reports' : '归档' },
      { value: 'members', label: isEn ? 'Members' : '成员' },
      { value: 'schedule', label: isEn ? 'Schedule' : '日程' },
      { value: 'publications', label: isEn ? 'Papers' : '成果' },
      { value: 'resources', label: isEn ? 'Links' : '资源' },
      { value: 'submit', label: isEn ? 'Submit' : '提交' },
    ];
    if (isAdmin) {
      items.push({ value: 'admin', label: isEn ? 'Admin' : '管理' });
    }
    return items;
  }, [isEn, isAdmin]);

  const showRepoLink = !config.privateMode && !config.hideRepoLinks && Boolean(config.repoUrl);

  const mobileTabItems: GlassTabBarItem<MobileTabKey>[] = [
    { value: 'home', label: isEn ? 'Home' : '首页', icon: <IconHome /> },
    { value: 'reports', label: isEn ? 'Reports' : '归档', icon: <IconArchive /> },
    { value: 'members', label: isEn ? 'Members' : '成员', icon: <IconScholars /> },
    { value: 'schedule', label: isEn ? 'Schedule' : '日程', icon: <IconCalendar /> },
    { value: 'more', label: isEn ? 'More' : '更多', icon: <IconMenu /> },
  ];

  const go = (val: NavKey) => {
    setDrawerOpen(false);
    navigate(routeMap[val]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const lastMoreChangeAtRef = useRef(0);

  const onMobileTabChange = (val: MobileTabKey) => {
    if (val === 'more') {
      lastMoreChangeAtRef.current = Date.now();
      setDrawerOpen(true);
      return;
    }
    go(val);
  };

  const handleMobileBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mobileValue !== 'more') return;
    if (Date.now() - lastMoreChangeAtRef.current < 350) return;
    const tab = (e.target as HTMLElement | null)?.closest?.('[role="tab"]');
    if (!tab) return;
    const tabs = e.currentTarget.querySelectorAll('[role="tab"]');
    if (tabs.length > 0 && tabs[tabs.length - 1] === tab) {
      setDrawerOpen((v) => !v);
    }
  };

  const mobileValue: MobileTabKey = drawerOpen
    ? 'more'
    : (['home', 'reports', 'members', 'schedule'] as NavKey[]).includes(activeKey)
      ? (activeKey as MobileTabKey)
      : 'more';

  return (
    <div className="relative flex min-h-screen w-full min-w-[320px] flex-col overflow-x-clip">
      <WarmAcademicBackdrop />

      {/* Top Floating WebGL2 Liquid Glass Header */}
      <header className="sticky top-0 z-40 px-4 pt-3.5 pb-2 sm:px-6">
        <div className="mx-auto flex max-w-[1220px] items-center justify-between gap-3">
          {/* Brand Seal Capsule */}
          <GlassButton
            asChild
            size="md"
            className="!px-3 sm:!px-3.5 sm:!pr-4 shrink-0"
          >
            <Link to={`${prefix}/`} className="inline-flex items-center gap-2.5 no-underline">
              <LabSeal className="h-6 w-6 shrink-0" />
              <span
                className="font-editorial text-[14.5px] font-bold tracking-tight"
                style={{ color: 'var(--color-main-title)' }}
              >
                {isEn ? config.shortName.en : config.shortName.zh}
              </span>
            </Link>
          </GlassButton>

          {/* Center WebGL2 Magnifying Lens Tabs (Desktop) */}
          <nav className="hidden lg:flex items-center" aria-label={isEn ? 'Primary navigation' : '主导航'}>
            <GlassTabs
              options={navOptions}
              value={activeKey}
              onValueChange={go}
              size="md"
              aria-label={isEn ? 'Primary navigation' : '主导航'}
            />
          </nav>

          {/* Right Utility Controls in One Unified Glass Body */}
          <div className="flex items-center gap-2 shrink-0">
            {config.privateMode && (
              <GlassBadge dotColor="#C65911" className="hidden sm:inline-flex">
                {isEn ? 'Internal' : '内部'}
              </GlassBadge>
            )}

            <GlassButton
              key={isMember && user ? `user-${user.id}` : 'guest'}
              asChild
              size="sm"
              material={isMember ? undefined : 'tinted'}
              className={`hidden sm:inline-flex ${isMember ? '' : 'bg-[#1E3246] text-[#FCF9F2]'}`}
            >
              <Link to={`${prefix}/auth`} className="no-underline">
                {isMember && user
                  ? isEn
                    ? `Hello, ${user.name}`
                    : `你好，${user.name}`
                  : isEn
                    ? 'Sign In'
                    : '登录 / 注册'}
              </Link>
            </GlassButton>

            <GlassButtonGroup size="md" aria-label={isEn ? 'Utilities' : '工具栏'}>
              <GlassButtonGroupItem
                aria-label={isEn ? 'Search (⌘K)' : '搜索 (⌘K)'}
                onClick={() => setSearchOpen(true)}
              >
                <IconSearch className="h-4 w-4" />
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem
                aria-label={isEn ? '切换为中文' : 'Switch to English'}
                onClick={toggleLocale}
              >
                <span className="text-[12px] font-semibold tracking-wide">{isEn ? '中' : 'EN'}</span>
              </GlassButtonGroupItem>
              <GlassButtonGroupItem
                aria-label={theme === 'dark' ? (isEn ? 'Light mode' : '浅色模式') : (isEn ? 'Dark mode' : '深色模式')}
                onClick={toggleTheme}
              >
                {theme === 'dark' ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
              </GlassButtonGroupItem>
              {showRepoLink && (
                <span className="hidden lg:flex items-center">
                  <GlassButtonGroupSeparator />
                  <GlassButtonGroupItem asChild aria-label="GitHub">
                    <a href={config.repoUrl} target="_blank" rel="noopener noreferrer">
                      <IconGithub className="h-4 w-4" />
                    </a>
                  </GlassButtonGroupItem>
                </span>
              )}
              <span className="flex lg:hidden items-center">
                <GlassButtonGroupSeparator />
                <GlassButtonGroupItem
                  aria-label={isEn ? 'More pages' : '更多页面'}
                  onClick={() => setDrawerOpen((v) => !v)}
                >
                  {drawerOpen ? <IconX className="h-4 w-4" /> : <IconMenu className="h-4 w-4" />}
                </GlassButtonGroupItem>
              </span>
            </GlassButtonGroup>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#181613]/25 px-4 pt-20 backdrop-blur-md lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="paper-sheet w-full max-w-sm p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 text-xs font-semibold tracking-widest uppercase" style={{ color: 'var(--color-accent)' }}>
              {isEn ? 'Directory' : '全站目录'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {navOptions.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => go(item.value)}
                  className="rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors"
                  style={{
                    backgroundColor: activeKey === item.value ? 'var(--color-main-title)' : 'var(--bg-subtle)',
                    borderColor: activeKey === item.value ? 'var(--color-main-title)' : 'var(--border-light)',
                    color: activeKey === item.value ? '#FCF9F2' : 'var(--color-text)',
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border-light)' }}>
              <Link
                to={`${prefix}/auth`}
                onClick={() => setDrawerOpen(false)}
                className="block rounded-lg border px-3 py-2 text-center text-sm font-semibold no-underline"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-mid)',
                  color: 'var(--color-main-title)',
                }}
              >
                {isMember && user
                  ? isEn
                    ? `Hello, ${user.name}`
                    : `你好，${user.name}`
                  : isEn
                    ? 'Sign In / Register (Guest: View Only)'
                    : '登录 / 注册（当前游客仅查看）'}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 flex-1 px-4 pt-5 pb-28 sm:px-6 lg:pb-16">
        <div className="mx-auto max-w-[1220px]">{children}</div>
      </main>

      {/* Editorial Footer (kept at z-[1], strictly below main content, headers, and modals) */}
      <footer className="relative z-[1] hidden px-4 pb-8 sm:px-6 lg:block">
        <div className="mx-auto max-w-[1220px]">
          <div
            className="paper-card grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 py-4 text-[13px]"
            style={{ color: 'var(--color-muted)' }}
          >
            <div className="flex flex-wrap items-center gap-2.5 justify-self-start">
              <LabSeal className="h-5 w-5" />
              <span className="font-editorial font-semibold" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? config.name.en : config.name.zh}
              </span>
              <span>·</span>
              <span>
                {config.privateMode
                  ? isEn
                    ? 'Internal Use Only'
                    : '内部资料 · 请勿外传'
                  : isEn
                    ? config.affiliation.en
                    : config.affiliation.zh}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 justify-self-center">
              <span className="inline-flex items-center gap-1.5">
                <IconPin className="h-3.5 w-3.5" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
                {isEn ? config.contact.location.en : config.contact.location.zh}
              </span>
              {config.contact?.email && (
                <span className="inline-flex items-center gap-1.5">
                  <IconMail className="h-3.5 w-3.5" style={{ color: 'var(--color-accent)' } as React.CSSProperties} />
                  {config.contact.email}
                </span>
              )}
            </div>

            <div className="font-mono text-[12px] justify-self-end">
              © {new Date().getFullYear()}
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Floating WebGL2 Bottom Tab Bar */}
      <div
        className="fixed inset-x-3 z-40 flex justify-center lg:hidden"
        style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        onClick={handleMobileBarClick}
      >
        <GlassTabBar
          items={mobileTabItems}
          value={mobileValue}
          onValueChange={onMobileTabChange}
          aria-label={isEn ? 'Mobile navigation' : '底部导航'}
          className="w-full max-w-[440px]"
        />
      </div>

      <SearchDialog />
    </div>
  );
}
