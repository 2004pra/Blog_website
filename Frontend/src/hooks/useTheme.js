import { useCallback, useState } from 'react';

// Dark / light theme, saved in localStorage and applied as <html data-theme="…">
export default function useTheme() {
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'dark'
  );

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('koma-theme', next);
      return next;
    });
  }, []);

  return { theme, toggle };
}
