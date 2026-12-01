'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // next-themes の定番の書き方(マウント後に表示)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  return (
    <button
      type="button"
      data-testid="theme-toggle"
      className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      {mounted ? (resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode') : 'Theme'}
    </button>
  );
}
