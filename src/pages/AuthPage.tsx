import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GlassButton, GlassTabs, type GlassTabOption } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { toast } from '@/components/liquid-glass/glass-toast';
import { IconCheck, IconScholars, IconShield } from '@/components/AcademicIcons';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';
import { useLiveMembers } from '@/lib/members';

const ROLE_OPTIONS = [
  { value: 'PhD', zh: '博士研究生', en: 'Ph.D. Student' },
  { value: 'Master', zh: '硕士研究生', en: 'M.S. Student' },
  { value: 'Undergrad', zh: '本科生', en: 'Undergraduate' },
  { value: 'Postdoc', zh: '博士后', en: 'Postdoctoral Fellow' },
  { value: 'PI', zh: '负责人 / 教授', en: 'PI / Professor' },
  { value: 'Alumni', zh: '校友 / 已毕业', en: 'Alumni' },
] as const;

export function AuthPage() {
  const { isEn, prefix } = useApp();
  const { user, isMember, isLabMember, isAdmin, isSuperAdmin, login, updateProfile, register, logout, enterGuestMode } = useAuth();
  const { refreshMembers } = useLiveMembers();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Register state
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [role, setRole] = useState<string>('Master');
  const [isLabMemberFlag, setIsLabMemberFlag] = useState<boolean>(true);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [focus, setFocus] = useState('');
  const [homepage, setHomepage] = useState('');
  const [bio, setBio] = useState('');
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regField, setRegField] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

  // Own profile editing state
  const [pNameEn, setPNameEn] = useState('');
  const [pFocus, setPFocus] = useState('');
  const [pHomepage, setPHomepage] = useState('');
  const [pBio, setPBio] = useState('');
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPass2, setNewPass2] = useState('');
  const [pSaving, setPSaving] = useState(false);
  const [pError, setPError] = useState('');

  useEffect(() => {
    if (user) {
      setPNameEn(user.name_en || '');
      setPFocus(user.focus || '');
      setPHomepage(user.homepage || '');
      setPBio(user.bio || '');
    }
  }, [user]);

  const tabOptions: GlassTabOption<'login' | 'register'>[] = [
    { value: 'login', label: isEn ? 'Member Sign In' : '成员登录' },
    { value: 'register', label: isEn ? 'Apply to Register' : '初次注册申请' },
  ];

  const onLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!loginEmail.trim() || !loginPassword) {
      setLoginError(isEn ? 'Please enter email and password.' : '请填写邮箱和密码。');
      return;
    }
    setLoginLoading(true);
    const res = await login(loginEmail.trim(), loginPassword);
    setLoginLoading(false);
    if (!res.ok) {
      setLoginError(res.error || (isEn ? 'Sign in failed.' : '登录失败。'));
      return;
    }
    toast.success(isEn ? 'Signed in' : '登录成功', {
      description: isEn ? 'Permissions updated.' : '已切换为成员账号权限。',
    });
    const next = searchParams.get('next');
    navigate(next && next.startsWith('/') ? next : `${prefix}/`);
  };

  const onRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegField('');
    setRegSuccess('');

    if (!name.trim()) return setRegError(isEn ? 'Name is required.' : '请填写姓名。');
    if (!studentId.trim()) {
      setRegError(isEn ? 'Student ID is required.' : '请填写学号。');
      return setRegField('student_id');
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setRegError(isEn ? 'Please enter a valid email.' : '请填写有效的邮箱地址。');
      return setRegField('email');
    }
    if (password.length < 6) return setRegError(isEn ? 'Password must be at least 6 characters.' : '登录密码至少需要 6 位字符。');
    if (password !== password2) return setRegError(isEn ? 'Passwords do not match.' : '两次输入的密码不一致。');

    setRegLoading(true);
    const res = await register({
      name: name.trim(),
      student_id: studentId.trim(),
      email: email.trim(),
      password,
      name_en: nameEn.trim(),
      role,
      is_lab_member: isLabMemberFlag,
      year: year.trim(),
      focus: focus.trim(),
      homepage: homepage.trim(),
      bio: bio.trim(),
    });
    setRegLoading(false);

    if (!res.ok) {
      setRegError(res.error || (isEn ? 'Registration failed.' : '注册失败。'));
      return setRegField(res.field || '');
    }

    setRegSuccess(res.message || (isEn ? 'Application submitted. Wait for admin approval.' : '注册申请已提交！请等待管理员审核通过后再正式登录。'));
    toast.success(isEn ? 'Application Submitted' : '注册申请已提交', {
      description: isEn ? 'Please wait for admin approval.' : '请等待管理员审核通过后再正式登录。',
    });
    setName('');
    setStudentId('');
    setEmail('');
    setPassword('');
    setPassword2('');
    setNameEn('');
    setIsLabMemberFlag(true);
    setFocus('');
    setHomepage('');
    setBio('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setPError('');
    if (newPass) {
      if (newPass.length < 6) return setPError('新密码至少需要 6 位字符。');
      if (newPass !== newPass2) return setPError('两次输入的新密码不一致。');
      if (!curPass) return setPError('修改密码需要填写当前密码。');
    }
    setPSaving(true);
    const res = await updateProfile({
      name_en: pNameEn.trim(),
      focus: pFocus.trim(),
      homepage: pHomepage.trim(),
      bio: pBio.trim(),
      ...(newPass ? { current_password: curPass, new_password: newPass } : {}),
    });
    setPSaving(false);
    if (!res.ok) {
      setPError(res.error || '保存失败。');
      return;
    }
    setCurPass('');
    setNewPass('');
    setNewPass2('');
    toast.success(isEn ? 'Profile saved' : '个人资料已保存');
    await refreshMembers();
  };

  const onGuest = () => {
    enterGuestMode();
    navigate(`${prefix}/members/`);
  };

  if (isMember && user) {
    return (
      <div className="mx-auto max-w-[740px] space-y-6 pt-4">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
          <div>
            <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
              {isEn ? 'Account Center' : '个人中心'}
            </div>
            <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.4vw,2.4rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? `Hello, ${user.name}` : `你好，${user.name}`}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--color-muted)' }}>
              <span className="font-mono">{user.student_id}</span>
              <span>·</span>
              <span className="font-mono">{user.email}</span>
              {isSuperAdmin ? (
                <span className="acad-badge acad-badge-ochre">超级管理员</span>
              ) : isAdmin ? (
                <span className="acad-badge acad-badge-navy">管理员</span>
              ) : isLabMember ? (
                <span className="acad-badge acad-badge-moss">课题组成员</span>
              ) : (
                <span className="acad-badge">非课题组成员</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <GlassButton
                asChild
                size="sm"
                material="tinted"
                className="bg-[#1E3246] text-[#FCF9F2]"
                icon={<IconShield className="h-3.5 w-3.5" />}
              >
                <Link to={`${prefix}/admin`}>{isEn ? 'Admin Console' : '进入管理后台'}</Link>
              </GlassButton>
            )}
            <GlassButton
              size="sm"
              onClick={async () => {
                await logout();
                toast.success(isEn ? 'Signed out' : '已退出登录');
              }}
            >
              {isEn ? 'Sign Out' : '退出登录'}
            </GlassButton>
          </div>
        </header>

        <form onSubmit={onSaveProfile} className="paper-sheet space-y-5 p-6 sm:p-9">
          <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-light)' }}>
            <h2 className="font-editorial text-lg font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Personal Profile' : '编辑个人资料'}
            </h2>
            <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
              {isEn ? 'Name, ID & email can only be changed by an admin' : '姓名、学号与绑定邮箱如需更改请联系管理员'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'English Name / Pinyin' : '英文名 / 拼音'}
              </label>
              <GlassInput value={pNameEn} onValueChange={setPNameEn} placeholder="e.g. Ming Zhang" className="w-full" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Research Interests (comma-separated)' : '研究方向（逗号分隔）'}
              </label>
              <GlassInput value={pFocus} onValueChange={setPFocus} placeholder="多模态学习, 可信 AI" className="w-full" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Personal Homepage' : '个人主页'}
            </label>
            <GlassInput value={pHomepage} onValueChange={setPHomepage} placeholder="https://..." className="w-full" />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Short Bio' : '个人简介'}
            </label>
            <textarea
              value={pBio}
              onChange={(e) => setPBio(e.target.value)}
              rows={3}
              className="w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border-mid)', color: 'var(--color-body)' }}
            />
          </div>

          <div className="space-y-4 border-t pt-4" style={{ borderColor: 'var(--border-light)' }}>
            <div className="text-xs font-semibold" style={{ color: 'var(--color-muted)' }}>
              {isEn ? 'Change Password (leave blank to keep current)' : '修改登录密码（不改请留空）'}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <GlassInput type="password" value={curPass} onValueChange={setCurPass} placeholder="当前密码" className="w-full" />
              <GlassInput type="password" value={newPass} onValueChange={setNewPass} placeholder="新密码（≥6位）" className="w-full" />
              <GlassInput type="password" value={newPass2} onValueChange={setNewPass2} placeholder="确认新密码" className="w-full" />
            </div>
          </div>

          {pError && (
            <div className="rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: 'var(--bg-limit)', borderColor: 'var(--border-limit)', color: 'var(--color-limit)' }}>
              {pError}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <GlassButton
              type="submit"
              size="md"
              material="tinted"
              disabled={pSaving}
              className="bg-[#1E3246] text-[#FCF9F2]"
            >
              {pSaving ? '保存中...' : '保存个人资料'}
            </GlassButton>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[680px] space-y-6 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
          {isEn ? 'Lab Member Portal' : '课题组身份认证'}
        </div>
        <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.5rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Sign In or Apply' : '成员登录 / 注册申请'}
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isEn
            ? 'Guests may browse the Members directory and Publications list only. Approved non-lab members may view full content online; lab members have full download & upload access.'
            : '游客仅允许查看成员列表与科研成果；已登录的非课题组成员可在线查看完整内容（不可上传或下载）；课题组成员拥有完整权限。'}
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <GlassTabs
          options={tabOptions}
          value={tab}
          onValueChange={(v) => {
            setTab(v);
            setLoginError('');
            setRegError('');
            setRegField('');
          }}
          size="md"
          aria-label={isEn ? 'Authentication mode' : '登录或注册'}
        />

        <button
          type="button"
          onClick={onGuest}
          className="cursor-pointer text-xs underline underline-offset-4 hover:text-[var(--color-main-title)]"
          style={{ color: 'var(--color-muted)' }}
        >
          {isEn ? 'Continue as Guest (Members & Papers)' : '以游客身份浏览（仅成员与成果）'}
        </button>
      </div>

      {tab === 'login' ? (
        <form onSubmit={onLogin} noValidate className="paper-sheet space-y-5 p-6 sm:p-9">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Bound Email *' : '绑定邮箱 *'}
            </label>
            <GlassInput type="email" value={loginEmail} onValueChange={setLoginEmail} placeholder="name@example.edu" className="w-full" />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Password *' : '登录密码 *'}
            </label>
            <GlassInput type="password" value={loginPassword} onValueChange={setLoginPassword} placeholder={isEn ? 'Enter your password' : '输入注册时设置的密码'} className="w-full" />
          </div>

          {loginError && (
            <div className="rounded-xl border px-4 py-3 text-sm" style={{ backgroundColor: 'var(--bg-limit)', borderColor: 'var(--border-limit)', color: 'var(--color-limit)' }}>
              {loginError}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <GlassButton
              type="submit"
              size="lg"
              material="tinted"
              disabled={loginLoading}
              className="bg-[#1E3246] text-[#FCF9F2]"
            >
              {loginLoading ? (isEn ? 'Signing in...' : '登录中...') : isEn ? 'Sign In' : '登录'}
            </GlassButton>
          </div>
        </form>
      ) : (
        <form onSubmit={onRegister} noValidate className="paper-sheet space-y-5 p-6 sm:p-9">
          <div className="rounded-xl border px-4 py-3 text-[13px] leading-relaxed" style={{ backgroundColor: 'var(--bg-fact)', borderColor: 'var(--border-fact)', color: 'var(--color-h1)' }}>
            {isEn
              ? 'Each person can bind only one email and one student ID. Duplicate IDs or emails are rejected automatically. To change your email later, contact the admin.'
              : '每人仅限绑定一个邮箱与一个学号（作为唯一身份依据，系统自动查重）；审核通过后方可登录。如需更改绑定邮箱请联系管理员。'}
          </div>

          {regSuccess && (
            <div className="rounded-xl border px-4 py-3.5 text-sm leading-relaxed" style={{ backgroundColor: 'var(--bg-proof)', borderColor: 'var(--border-proof)', color: 'var(--color-main-title)' }}>
              <div className="flex items-center gap-2 font-semibold">
                <IconCheck className="h-4 w-4" />
                {regSuccess}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Full Name *' : '姓名 *'}
              </label>
              <GlassInput value={name} onValueChange={setName} placeholder={isEn ? 'e.g. Ming Zhang' : '如：张明'} className="w-full" />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Student ID *' : '学号 *'}
              </label>
              <GlassInput
                value={studentId}
                onValueChange={(v) => {
                  setStudentId(v);
                  if (regField === 'student_id') {
                    setRegField('');
                    setRegError('');
                  }
                }}
                placeholder={isEn ? 'e.g. 20260001' : '如：20260001'}
                className="w-full"
              />
              {regField === 'student_id' && regError && (
                <div className="text-xs font-semibold" style={{ color: 'var(--color-limit)' }}>{regError}</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Unique Email *' : '绑定邮箱 *'}
              </label>
              <GlassInput
                type="email"
                value={email}
                onValueChange={(v) => {
                  setEmail(v);
                  if (regField === 'email') {
                    setRegField('');
                    setRegError('');
                  }
                }}
                placeholder="name@example.edu"
                className="w-full"
              />
              {regField === 'email' && regError && (
                <div className="text-xs font-semibold" style={{ color: 'var(--color-limit)' }}>{regError}</div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'English Name (optional)' : '英文名 / 拼音（选填）'}
              </label>
              <GlassInput value={nameEn} onValueChange={setNameEn} placeholder="e.g. Ming Zhang" className="w-full" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Password (min 6 chars) *' : '设置登录密码（至少 6 位）*'}
              </label>
              <GlassInput type="password" value={password} onValueChange={setPassword} placeholder="••••••" className="w-full" />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Confirm Password *' : '确认密码 *'}
              </label>
              <GlassInput type="password" value={password2} onValueChange={setPassword2} placeholder="••••••" className="w-full" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Lab member? *' : '是否为课题组成员？ *'}
            </label>
            <div className="flex items-center gap-6">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none" style={{ color: 'var(--color-body)' }}>
                <input
                  type="radio"
                  name="is_lab_member"
                  checked={isLabMemberFlag}
                  onChange={() => setIsLabMemberFlag(true)}
                  className="h-4 w-4 cursor-pointer accent-[#1E3246]"
                />
                <span>{isEn ? 'Yes' : '是'}</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none" style={{ color: 'var(--color-body)' }}>
                <input
                  type="radio"
                  name="is_lab_member"
                  checked={!isLabMemberFlag}
                  onChange={() => setIsLabMemberFlag(false)}
                  className="h-4 w-4 cursor-pointer accent-[#1E3246]"
                />
                <span>{isEn ? 'No' : '否'}</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Role *' : '身份 *'}
            </label>
            <div className="flex flex-wrap gap-2">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={`acad-badge cursor-pointer border px-3 py-1.5 text-[13px] ${role === opt.value ? 'active' : ''}`}
                >
                  {isEn ? opt.en : opt.zh}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Year Joined (optional)' : '入学 / 加入年份（选填）'}
              </label>
              <GlassInput value={year} onValueChange={setYear} placeholder="2026" className="w-full" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
                {isEn ? 'Research Interests (optional)' : '研究方向（逗号分隔，选填）'}
              </label>
              <GlassInput value={focus} onValueChange={setFocus} placeholder={isEn ? 'VLM, Trustworthy AI' : '如：多模态学习, 可信 AI'} className="w-full" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Personal Homepage (optional)' : '个人主页（选填）'}
            </label>
            <GlassInput value={homepage} onValueChange={setHomepage} placeholder="https://..." className="w-full" />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold tracking-wide" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? 'Short Bio (optional)' : '简短简介（选填）'}
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={2}
              placeholder={isEn ? 'One sentence about your research focus.' : '一句话介绍你的研究方向。'}
              className="w-full resize-y rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border-mid)', color: 'var(--color-body)' }}
            />
          </div>

          {regError && (
            <div className="rounded-xl border px-4 py-3 text-sm font-medium" style={{ backgroundColor: 'var(--bg-limit)', borderColor: 'var(--border-limit)', color: 'var(--color-limit)' }}>
              {regError}
            </div>
          )}

          {regSuccess && (
            <div className="rounded-xl border px-4 py-3 text-sm font-medium" style={{ backgroundColor: 'var(--bg-proof)', borderColor: 'var(--border-proof)', color: 'var(--color-main-title)' }}>
              <div className="flex items-center gap-2">
                <IconCheck className="h-4 w-4 shrink-0" />
                <span>{regSuccess}</span>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <GlassButton
              type="submit"
              size="lg"
              material="tinted"
              disabled={regLoading}
              className="bg-[#1E3246] text-[#FCF9F2]"
              icon={<IconScholars className="h-4 w-4" />}
            >
              {regLoading ? (isEn ? 'Submitting...' : '正在提交...') : isEn ? 'Submit Registration' : '提交注册申请'}
            </GlassButton>
          </div>
        </form>
      )}
    </div>
  );
}
