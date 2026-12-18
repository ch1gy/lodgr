// ─────────────────────────────────────────────────────────────────────────────
// ThemeContext.tsx — light/dark mode for the whole app.
//
// Resolution order:
//   1. localStorage("lodgr.theme") if the user has explicitly chosen
//   2. matchMedia('(prefers-color-scheme: dark)') otherwise
//
// We apply the theme by setting [data-theme="dark"] on <html>; all dark-mode
// styling lives in CSS under `[data-theme="dark"]` selectors so it's
// statically analysable and never depends on JS for paint.
//
// When the user toggles, we use the View Transitions API (Chrome 111+,
// Safari 18) for a circular reveal that radiates from the toggle button —
// gorgeous on supporting browsers, gracefully a plain swap elsewhere.
// ─────────────────────────────────────────────────────────────────────────────

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { runThemeReveal, syncThemeColor } from '../shared/signature/themeReveal';

type Theme = 'light' | 'dark';
const LS_KEY = 'lodgr.theme';

interface ThemeState {
  theme: Theme;
  /** Toggle, optionally animating a circular reveal from the click point.
   *  Pass the originating <button>'s clientX/clientY for the cleanest effect. */
  toggle(opts?: { x?: number; y?: number }): void;
  /** Set explicitly (used by some debug paths). */
  setTheme(t: Theme): void;
}

const ThemeContext = createContext<ThemeState | null>(null);

// Read the persisted/system theme synchronously so we apply it before paint.
function readInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(LS_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* no-op */ }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

// Apply to <html> immediately — call this in main.tsx before React mounts so
// users never see a light-mode flash on dark systems.
export function applyInitialThemeSync(): void {
  const t = readInitialTheme();
  document.documentElement.setAttribute('data-theme', t);
  syncThemeColor();
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    return (document.documentElement.getAttribute('data-theme') as Theme | null) ?? readInitialTheme();
  });

  // Keep <html data-theme> in sync, and persist.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    syncThemeColor();
    try { localStorage.setItem(LS_KEY, theme); } catch { /* no-op */ }
  }, [theme]);

  // React to system theme changes ONLY when the user hasn't picked manually.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => {
      try {
        if (localStorage.getItem(LS_KEY)) return; // user has chosen
      } catch { /* private mode — fall through */ }
      setThemeState(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const setTheme = useCallback((t: Theme) => setThemeState(t), []);

  const toggle = useCallback(
    (opts?: { x?: number; y?: number }) => {
      const next: Theme = theme === 'dark' ? 'light' : 'dark';
      runThemeReveal(() => setThemeState(next), opts);
    },
    [theme],
  );

  return (
    <ThemeContext.Provider value={{ theme, toggle, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a <ThemeProvider>');
  return ctx;
}
