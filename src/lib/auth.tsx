import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { config } from '@/lib/data';

export interface AuthUser {
  id: string;
  student_id: string;
  email: string;
  name: string;
  name_en: string;
  role: string;
  is_admin: boolean;
  is_super_admin: boolean;
  is_lab_member: boolean;
  year: string;
  focus: string;
  homepage: string;
  bio: string;
  status: 'pending' | 'approved' | 'rejected' | 'disabled';
  member_id: string;
  created_at: string;
  reviewed_at: string;
  review_note: string;
}

interface AuthContextValue {
  apiBase: string;
  loading: boolean;
  user: AuthUser | null;
  token: string;
  isMember: boolean;
  isLabMember: boolean;
  canViewFull: boolean;
  canDownload: boolean;
  canUpload: boolean;
  isGuest: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (payload: {
    name_en?: string;
    focus?: string;
    homepage?: string;
    bio?: string;
    current_password?: string;
    new_password?: string;
  }) => Promise<{ ok: boolean; error?: string; message?: string }>;
  register: (payload: {
    name: string;
    student_id: string;
    email: string;
    password: string;
    name_en?: string;
    role: string;
    is_lab_member: boolean;
    year?: string;
    focus?: string;
    homepage?: string;
    bio?: string;
  }) => Promise<{ ok: boolean; field?: string; message?: string; error?: string }>;
  logout: () => Promise<void>;
  enterGuestMode: () => void;
  authHeaders: () => Record<string, string>;
}

const TOKEN_KEY = 'lab-auth-token';
const GUEST_KEY = 'lab-guest-mode';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const apiBase = (config.submission?.endpoint || '').trim().replace(/\/+$/, '');
  const [token, setToken] = useState<string>(() => {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(token && apiBase));
  const [guestFlag, setGuestFlag] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUEST_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!token || !apiBase) {
      setUser(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`${apiBase}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('unauthorized');
        const data = (await res.json()) as { ok: boolean; user?: AuthUser };
        if (!cancelled && data.ok && data.user) {
          setUser(data.user);
        } else if (!cancelled) {
          setUser(null);
          setToken('');
          try {
            localStorage.removeItem(TOKEN_KEY);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
          setToken('');
          try {
            localStorage.removeItem(TOKEN_KEY);
          } catch {
            // ignore
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, apiBase]);

  const login = useCallback(
    async (email: string, password: string) => {
      if (!apiBase) return { ok: false, error: '在线认证服务尚未配置。' };
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch(`${apiBase}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.token || !data.user) {
          return { ok: false, error: data.error || '登录失败，请检查邮箱与密码。' };
        }
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
          localStorage.removeItem(GUEST_KEY);
        } catch {
          // ignore
        }
        setGuestFlag(false);
        setToken(data.token);
        setUser(data.user);
        return { ok: true };
      } catch (err: any) {
        window.clearTimeout(timer);
        if (err?.name === 'AbortError') {
          return { ok: false, error: '请求超时（超过 15 秒），当前网络访问认证服务较慢，请稍后重试。' };
        }
        return { ok: false, error: '网络连接失败，请检查网络后重试。' };
      }
    },
    [apiBase],
  );

  const register = useCallback(
    async (payload: {
      name: string;
      student_id: string;
      email: string;
      password: string;
      name_en?: string;
      role: string;
      is_lab_member: boolean;
      year?: string;
      focus?: string;
      homepage?: string;
      bio?: string;
    }) => {
      if (!apiBase) return { ok: false, error: '在线认证服务尚未配置。' };
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);
      try {
        const res = await fetch(`${apiBase}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          field?: string;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            field: data.field,
            error: data.error || '注册申请提交失败，请稍后重试。',
          };
        }
        return { ok: true, message: data.message };
      } catch (err: any) {
        window.clearTimeout(timer);
        if (err?.name === 'AbortError') {
          return { ok: false, error: '请求超时（超过 15 秒），当前网络访问注册服务较慢，请稍后重试。' };
        }
        return { ok: false, error: '网络连接失败，请检查网络后重试。' };
      }
    },
    [apiBase],
  );

  const logout = useCallback(async () => {
    if (token && apiBase) {
      fetch(`${apiBase}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
    setToken('');
    setUser(null);
  }, [token, apiBase]);

  const enterGuestMode = useCallback(() => {
    try {
      localStorage.setItem(GUEST_KEY, '1');
    } catch {
      // ignore
    }
    setGuestFlag(true);
  }, []);

  const authHeaders = useCallback((): Record<string, string> => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  const updateProfile = useCallback(
    async (payload: {
      name_en?: string;
      focus?: string;
      homepage?: string;
      bio?: string;
      current_password?: string;
      new_password?: string;
    }) => {
      if (!apiBase || !token) return { ok: false, error: '请先登录。' };
      try {
        const res = await fetch(`${apiBase}/auth/profile`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: AuthUser;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || '保存失败，请重试。' };
        }
        if (data.user) setUser(data.user);
        return { ok: true, message: data.message };
      } catch {
        return { ok: false, error: '网络连接失败，请重试。' };
      }
    },
    [apiBase, token],
  );

  const isMember = Boolean(user && user.status === 'approved');
  const isAdmin = Boolean(isMember && (user?.is_admin || user?.is_super_admin));
  const isSuperAdmin = Boolean(isMember && user?.is_super_admin);
  const isLabMember = Boolean(isMember && (user?.is_lab_member || isAdmin));
  const canViewFull = isMember;
  const canDownload = isLabMember;
  const canUpload = isLabMember;
  const isGuest = !isMember && (guestFlag || !loading);

  return (
    <AuthContext.Provider
      value={{
        apiBase,
        loading,
        user,
        token,
        isMember,
        isLabMember,
        canViewFull,
        canDownload,
        canUpload,
        isGuest,
        isAdmin,
        isSuperAdmin,
        login,
        updateProfile,
        register,
        logout,
        enterGuestMode,
        authHeaders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
