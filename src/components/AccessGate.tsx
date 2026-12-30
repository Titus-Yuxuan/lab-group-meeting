import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { GlassButton } from '@/components/liquid-glass';
import { IconJournal, IconScholars, IconShield } from '@/components/AcademicIcons';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';

export function AccessGate({
  mode,
  children,
}: {
  mode: 'login' | 'lab-member';
  children: React.ReactNode;
}) {
  const { isEn, prefix } = useApp();
  const { loading, canViewFull, isLabMember } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-[680px] pt-10 text-center text-sm" style={{ color: 'var(--color-muted)' }}>
        {isEn ? 'Verifying session...' : '正在验证登录状态...'}
      </div>
    );
  }

  if (!canViewFull) {
    const nextUrl = encodeURIComponent(location.pathname + location.search);
    return (
      <div className="mx-auto max-w-[680px] space-y-6 pt-8">
        <div className="paper-sheet space-y-5 p-8 text-center sm:p-11">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-main-title)',
            }}
          >
            <IconShield className="h-7 w-7" />
          </div>
          <h1 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Sign In Required' : '请先登录后查看'}
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Guests may browse the Members directory and Publications list only. Please sign in with an approved account to access reports, schedules, resources, and other content.'
              : '游客仅允许查看首页公开信息、「课题组成员列表」和「科研成果列表」。查看汇报归档、日程、资源及上传内容请先登录已通过审核的账号。'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <GlassButton
              asChild
              material="tinted"
              size="md"
              className="bg-[#1E3246] text-[#FCF9F2]"
            >
              <Link to={`${prefix}/auth?next=${nextUrl}`}>
                {isEn ? 'Sign In' : '去登录'}
              </Link>
            </GlassButton>
            <GlassButton asChild size="md">
              <Link to={`${prefix}/auth?tab=register`}>
                {isEn ? 'Register' : '注册申请'}
              </Link>
            </GlassButton>
          </div>
          <div
            className="flex flex-wrap justify-center gap-4 border-t pt-5 text-xs"
            style={{ borderColor: 'var(--border-light)' }}
          >
            <Link
              to={`${prefix}/members/`}
              className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-[var(--color-main-title)]"
              style={{ color: 'var(--color-muted)' }}
            >
              <IconScholars className="h-3.5 w-3.5" />
              {isEn ? 'Members Directory' : '查看成员列表'}
            </Link>
            <Link
              to={`${prefix}/publications`}
              className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-[var(--color-main-title)]"
              style={{ color: 'var(--color-muted)' }}
            >
              <IconJournal className="h-3.5 w-3.5" />
              {isEn ? 'Publications List' : '查看科研成果'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'lab-member' && !isLabMember) {
    return (
      <div className="mx-auto max-w-[680px] space-y-6 pt-8">
        <div className="paper-sheet space-y-5 p-8 text-center sm:p-11">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-main-title)',
            }}
          >
            <IconShield className="h-7 w-7" />
          </div>
          <h1 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Lab Members Only' : '仅限课题组成员使用'}
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {isEn
              ? 'Your account is approved for full online viewing, but uploads and downloads are restricted to lab members. Contact the admin if you should be marked as a lab member.'
              : '你当前为「已登录 · 非课题组成员」账号，可在线查看全部内容，但不可上传或下载文件。如你是本课题组成员，请联系管理员在后台调整身份。'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <GlassButton
              asChild
              material="tinted"
              size="md"
              className="bg-[#1E3246] text-[#FCF9F2]"
            >
              <Link to={`${prefix}/reports/`}>
                {isEn ? 'Browse Reports' : '浏览汇报归档'}
              </Link>
            </GlassButton>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
