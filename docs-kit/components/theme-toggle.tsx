'use client';
import { useEffect, useState } from 'react';
import { messages, type Language } from '../lib/i18n';
import { themeStorageKey } from '../lib/theme';

type Theme = 'light' | 'dark';
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#ffffff' : '#0a0a0b');
}
export function ThemeToggle({ language }: { language: Language }) {
  const [theme, setTheme] = useState<Theme>('light');
  const t = messages[language];
  useEffect(() => {
    const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    setTheme(current); applyTheme(current);
  }, []);
  const label = theme === 'dark' ? t.lightMode : t.darkMode;
  return <button type="button" className="icon-button theme" aria-label={label} title={label} onClick={() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next); setTheme(next);
    try { localStorage.setItem(themeStorageKey, next); } catch {}
  }}>
    <svg className="theme-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
    <svg className="theme-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M20.5 13.3A8.6 8.6 0 0 1 10.7 3.5 8.7 8.7 0 1 0 20.5 13.3Z"/></svg>
  </button>;
}
