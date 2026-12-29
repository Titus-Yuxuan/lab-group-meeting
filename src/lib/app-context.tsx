import React, { createContext, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

type Theme = 'light' | 'dark';

interface AppContextValue {
  isEn: boolean;
  prefix: string;
  theme: Theme;
  toggleTheme: () => void;
  toggleLocale: () => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  const isEn = /^\/en(\/|$)/.test(location.pathname);
  const prefix = isEn ? '/en' : '';

  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    }
    return 'light';
  });

  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.lang = isEn ? 'en-US' : 'zh-CN';
    try {
      localStorage.setItem('lab-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme, isEn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const toggleLocale = () => {
    const p = location.pathname;
    if (isEn) {
      const target = p.replace(/^\/en(?=\/|$)/, '') || '/';
      navigate(target + location.search);
    } else {
      const target = p === '/' ? '/en/' : `/en${p}`;
      navigate(target + location.search);
    }
  };

  return (
    <AppContext.Provider
      value={{
        isEn,
        prefix,
        theme,
        toggleTheme,
        toggleLocale,
        searchOpen,
        setSearchOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
