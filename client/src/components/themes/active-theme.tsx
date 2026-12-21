'use client';

import { ReactNode, createContext, useContext, useCallback, useEffect, useState } from 'react';

import { DEFAULT_THEME, THEMES } from './theme.config';

const COOKIE_NAME = 'active_theme';

function setThemeCookie(theme: string) {
  if (typeof window === 'undefined') return;

  document.cookie = `${COOKIE_NAME}=${theme}; path=/; max-age=31536000; SameSite=Lax; ${window.location.protocol === 'https:' ? 'Secure;' : ''}`;
}

type ThemeContextType = {
  activeTheme: string;
  setActiveTheme: (theme: string) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ActiveThemeProvider({
  children,
  initialTheme
}: {
  children: ReactNode;
  initialTheme?: string;
}) {
  const [activeTheme, updateTheme] = useState(initialTheme || DEFAULT_THEME);
  const setActiveTheme = useCallback((value: string) => {
    if (!THEMES.some((t) => t.value === value)) return;
    setThemeCookie(value);
    updateTheme(value);
    try {
      // Notify other open tabs. The cookie remains the source for server rendering.
      localStorage.setItem(COOKIE_NAME, value);
    } catch {
      // The current tab still works if the browser blocks local storage.
    }
  }, []);

  useEffect(() => {
    function sync(event: StorageEvent) {
      const value = event.newValue;
      if (event.key === COOKIE_NAME && value && THEMES.some((t) => t.value === value))
        updateTheme(value);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
  }, [activeTheme]);

  return (
    <ThemeContext.Provider value={{ activeTheme, setActiveTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeConfig() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useThemeConfig must be used within an ActiveThemeProvider');
  }
  return context;
}
