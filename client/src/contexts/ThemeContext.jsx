import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id || user?._id;
  const [theme, setTheme] = useState(() => localStorage.getItem('icc-theme') || 'dark');

  useEffect(() => {
    if (!userId) return;
    const savedTheme = user.theme || localStorage.getItem(`icc-theme:${userId}`);
    if (savedTheme) setTheme(savedTheme);
  }, [userId, user?.theme]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('icc-theme', theme);
    if (userId) localStorage.setItem(`icc-theme:${userId}`, theme);
  }, [theme, userId]);

  const value = useMemo(() => ({
    theme,
    toggleTheme: () => setTheme((current) => current === 'dark' ? 'light' : 'dark')
  }), [theme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
