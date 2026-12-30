import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassButton } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { toast } from '@/components/liquid-glass/glass-toast';
import {
  IconArrowRight,
  IconCheck,
  IconScholars,
  IconShield,
} from '@/components/AcademicIcons';
import { config } from '@/lib/data';
import { useApp } from '@/lib/app-context';

interface ApplyResult {
  ok: boolean;
  mode?: 'pr' | 'direct';
  prNumber?: number;
  memberId?: string;
  message?: string;
  error?: string;
}

const ROLE_OPTIONS = [
  { value: 'PhD', zh: '博士研究生', en: 'Ph.D. Student' },
  { value: 'Master', zh: '硕士研究生', en: 'M.S. Student' },
  { value: 'Undergrad', zh: '本科生', en: 'Undergraduate' },
  { value: 'Postdoc', zh: '博士后', en: 'Postdoctoral Fellow' },
  { value: 'PI', zh: '负责人 / 教授', en: 'PI / Professor' },
  { value: 'Alumni', zh: '校友 / 已毕业', en: 'Alumni' },
] as const;

export function MemberJoinPage() {
  const { isEn, prefix } = useApp();
  const baseEndpoint = (config.submission?.endpoint || '').trim().replace(/\/+$/, '');
  const endpoint = baseEndpoint ? `${baseEndpoint}/member-apply` : '';

  const [name, setName] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [role, setRole] = useState<string>('Master');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [focus, setFocus] = useState('');
  const [email, setEmail] = useState('');
  const [homepage, setHomepage] = useState('');
  const [bio, setBio] = useState('');
  const [passcode, setPasscode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<ApplyResult | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResult(null);

    if (!endpoint) {
      setErrorMsg(
        isEn
          ? 'The submission endpoint has not been configured yet.'
          : '在线申请通道尚未配置完成，请联系管理员。',
      );
      return;
    }
    if (!name.trim()) {
      setErrorMsg(isEn ? 'Please enter your name.' : '请填写你的姓名。');
      return;
    }
    if (year.trim() && !/^\d{4}$/.test(year.trim())) {
      setErrorMsg(isEn ? 'Year must be a 4-digit number.' : '加入年份请填写 4 位数字（如 2026）。');
      return;
    }
    if (homepage.trim() && !/^https?:\/\//i.test(homepage.trim())) {
      setErrorMsg(
        isEn
          ? 'Homepage URL must start with http:// or https://.'
          : '个人主页请填写以 http:// 或 https:// 开头的完整网址。',
      );
      return;
    }
    if (!passcode.trim()) {
      setErrorMsg(isEn ? 'Please enter the group passcode.' : '请输入课题组口令。');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          name_en: nameEn.trim(),
          role,
          year: year.trim(),
          focus: focus.trim(),
          email: email.trim(),
          homepage: homepage.trim(),
          bio: bio.trim(),
          passcode: passcode.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ApplyResult;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || (isEn ? 'Application failed.' : '申请提交失败，请稍后重试。'));
        return;
      }
      setResult(data);
      toast.success(isEn ? 'Application submitted' : '入组申请已提交', {
        description: data.message,
      });
      setName('');
      setNameEn('');
      setFocus('');
      setEmail('');
      setHomepage('');
      setBio('');
    } catch {
      setErrorMsg(
        isEn
          ? 'Network error. Please check your connection and try again.'
          : '网络请求失败，请检查网络连接后重试。',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[780px] space-y-6 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div
          className="text-[11px] font-semibold tracking-[0.14em] uppercase"
          style={{ color: 'var(--color-accent)' }}
        >
          {isEn ? 'New Member Application' : '新成员登记'}
        </div>
        <h1
          className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.5rem)] font-bold"
          style={{ color: 'var(--color-main-title)' }}
        >
          {isEn ? 'Join the Lab Directory' : '申请加入成员档案'}
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isEn
            ? 'Fill in your profile below and submit with the lab passcode. Once approved by the admin, your card will appear on the Members page and in the report upload selector.'
            : '填写个人简介与研究方向并输入课题组口令即可提交申请。经管理员审核通过后，你的档案将自动出现在「课题组成员」页面及汇报提交下拉框中。'}
        </p>
      </header>

      {!endpoint && (
        <div
          className="rounded-xl border px-5 py-4 text-[13.5px] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-innov)',
            borderColor: 'var(--border-innov)',
            color: 'var(--color-innov)',
          }}
        >
          <div className="mb-1 flex items-center gap-2 font-semibold">
            <IconShield className="h-4 w-4" />
            <span>{isEn ? 'Online Channel Not Ready' : '待启用在线申请通道'}</span>
          </div>
          <p className="m-0">
            {isEn
              ? 'Please ask the lab admin to configure SUBMIT_ENDPOINT.'
              : '管理员尚未配置在线提交接口，请联系管理员后再试。'}
          </p>
        </div>
      )}

      {result && (
        <div
          className="rounded-2xl border p-6"
          style={{
            backgroundColor: 'var(--bg-proof)',
            borderColor: 'var(--border-proof)',
          }}
        >
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: 'var(--color-proof)' }}
            >
              <IconCheck className="h-4 w-4" />
            </span>
            <div className="space-y-2">
              <div className="font-editorial text-lg font-bold" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Application Received' : '申请已提交成功'}
              </div>
              <p className="m-0 text-sm leading-relaxed" style={{ color: 'var(--color-body)' }}>
                {result.message}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {result.prNumber && (
                  <span className="acad-badge acad-badge-navy font-mono">#{result.prNumber}</span>
                )}
                {result.memberId && (
                  <span className="acad-badge acad-badge-moss font-mono">{result.memberId}</span>
                )}
              </div>
              <div className="pt-2">
                <GlassButton asChild size="sm" icon={<IconArrowRight className="h-3.5 w-3.5" />} iconPosition="end">
                  <Link to={`${prefix}/members/`}>
                    {isEn ? 'Back to Members' : '返回课题组成员'}
                  </Link>
                </GlassButton>
              </div>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={onSubmit} className="paper-sheet space-y-6 p-6 sm:p-9">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Name *' : '姓名 *'}
            </label>
            <GlassInput
              value={name}
              onValueChange={setName}
              placeholder={isEn ? 'e.g. Ming Chen' : '如：张明'}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'English Name (recommended)' : '英文名 / 拼音（推荐填写）'}
            </label>
            <GlassInput
              value={nameEn}
              onValueChange={setNameEn}
              placeholder="e.g. Ming Zhang"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Role *' : '身份 *'}
          </label>
          <div className="flex flex-wrap gap-2">
            {ROLE_OPTIONS.map((opt) => {
              const active = role === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={`acad-badge cursor-pointer border px-3 py-1.5 text-[13px] ${active ? 'active' : ''}`}
                >
                  {isEn ? opt.en : opt.zh}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Year Joined (optional)' : '加入 / 入学年份（选填）'}
            </label>
            <GlassInput
              value={year}
              onValueChange={setYear}
              placeholder="2026"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Email (optional)' : '联系邮箱（选填）'}
            </label>
            <GlassInput
              value={email}
              onValueChange={setEmail}
              placeholder="name@example.edu"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Research Interests (comma-separated)' : '研究方向（逗号分隔，选填）'}
            </label>
            <GlassInput
              value={focus}
              onValueChange={setFocus}
              placeholder={isEn ? 'e.g. VLM, Robustness' : '如：视觉语言模型, 可信 AI'}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Personal Homepage (optional)' : '个人主页链接（选填）'}
            </label>
            <GlassInput
              value={homepage}
              onValueChange={setHomepage}
              placeholder="https://..."
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Short Bio (optional)' : '简短个人简介（选填）'}
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            placeholder={
              isEn
                ? 'One or two sentences about your research focus.'
                : '用 1–2 句话介绍你的研究方向或目前负责的工作。'
            }
            className="w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors"
            style={{
              backgroundColor: 'var(--bg-soft)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-body)',
            }}
          />
        </div>

        <div className="space-y-1.5 border-t pt-5" style={{ borderColor: 'var(--border-light)' }}>
          <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
            {isEn ? 'Lab Submission Passcode *' : '课题组口令 *'}
          </label>
          <GlassInput
            type="password"
            value={passcode}
            onValueChange={setPasscode}
            placeholder={isEn ? 'Enter the internal passcode' : '输入管理员提供的内部口令'}
          />
        </div>

        {errorMsg && (
          <div
            className="rounded-xl border px-4 py-3 text-sm"
            style={{
              backgroundColor: 'var(--bg-limit)',
              borderColor: 'var(--border-limit)',
              color: 'var(--color-limit)',
            }}
          >
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Link
            to={`${prefix}/members/`}
            className="text-xs underline underline-offset-4 hover:text-[var(--color-main-title)]"
            style={{ color: 'var(--color-muted)' }}
          >
            {isEn ? 'Back to Members' : '返回课题组成员列表'}
          </Link>

          <GlassButton
            type="submit"
            size="lg"
            material="tinted"
            disabled={submitting}
            className="bg-[#1E3246] text-[#FCF9F2]"
            icon={<IconScholars className="h-4 w-4" />}
          >
            {submitting
              ? isEn
                ? 'Submitting...'
                : '正在提交...'
              : isEn
                ? 'Submit Application'
                : '提交入组申请'}
          </GlassButton>
        </div>
      </form>
    </div>
  );
}
