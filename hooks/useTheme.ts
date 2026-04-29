'use client';

/**
 * hooks/useTheme.ts
 * ─────────────────────────────────────────────────────────────
 * Manages the application colour theme (dark / light / system).
 *
 * Features:
 *  - Reads initial preference from localStorage + prefers-color-scheme
 *  - Applies theme class to <html> element immediately
 *  - Persists selection to localStorage
 *  - Exposes resolved theme ('dark' | 'light') regardless of
 *    whether 'system' is selected
 *  - Exports STATUS_COLOR_CLASS / CHART_COLORS re-exports for
 *    convenience so components import from one place
 * ─────────────────────────────────────────────────────────────
 */

import { useState, useEffect, useCallback } from 'react';
import {
  STATUS_COLOR_CLASS,
  STATUS_BG_CLASS,
  SEVERITY_COLOR_CLASS,
  CHART_COLORS,
} from '@/lib/utils/constants';
import type { PanelStatus, AlertSeverity } from '@/types/panel';

/* ══════════════════════════════════════════════════════════════
   TYPES
   ══════════════════════════════════════════════════════════════ */

export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme   = 'dark' | 'light';

const STORAGE_KEY = 'ssg-theme';

/* ══════════════════════════════════════════════════════════════
   HELPERS
   ══════════════════════════════════════════════════════════════ */

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'system') return getSystemTheme();
  return pref;
}

function applyTheme(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'light');
  root.classList.add(resolved);
  root.style.colorScheme = resolved;
}

function readStoredPreference(): ThemePreference {
  if (typeof localStorage === 'undefined') return 'dark';
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'dark' || stored === 'light' || stored === 'system') return stored;
  return 'dark'; // project default: always dark
}

/* ══════════════════════════════════════════════════════════════
   HOOK: useTheme
   ══════════════════════════════════════════════════════════════ */

export interface UseThemeReturn {
  /** User's selected preference */
  preference:    ThemePreference;
  /** The actual applied theme (never 'system') */
  resolved:      ResolvedTheme;
  /** True when resolved = 'dark' */
  isDark:        boolean;
  /** Change theme and persist */
  setTheme:      (pref: ThemePreference) => void;
  /** Toggle between dark and light */
  toggle:        () => void;

  /** Convenience: get the Tailwind text class for a PanelStatus */
  statusColor:   (status: PanelStatus) => string;
  /** Convenience: get the Tailwind bg+border class for a PanelStatus */
  statusBg:      (status: PanelStatus) => string;
  /** Convenience: get the Tailwind text class for an AlertSeverity */
  severityColor: (severity: AlertSeverity) => string;
  /** Recharts hex colours from the design token map */
  chartColors:   typeof CHART_COLORS;
}

export function useTheme(): UseThemeReturn {
  const [preference, setPreference] = useState<ThemePreference>('dark');
  const [resolved,   setResolved]   = useState<ResolvedTheme>('dark');

  // Hydrate from storage on mount
  useEffect(() => {
    const stored  = readStoredPreference();
    const theme   = resolveTheme(stored);
    setPreference(stored);
    setResolved(theme);
    applyTheme(theme);
  }, []);

  // Track system theme changes when preference = 'system'
  useEffect(() => {
    if (preference !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const theme = getSystemTheme();
      setResolved(theme);
      applyTheme(theme);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [preference]);

  const setTheme = useCallback((pref: ThemePreference) => {
    setPreference(pref);
    const theme = resolveTheme(pref);
    setResolved(theme);
    applyTheme(theme);
    try { localStorage.setItem(STORAGE_KEY, pref); } catch { /* SSR */ }
  }, []);

  const toggle = useCallback(() => {
    setTheme(resolved === 'dark' ? 'light' : 'dark');
  }, [resolved, setTheme]);

  return {
    preference,
    resolved,
    isDark:        resolved === 'dark',
    setTheme,
    toggle,
    statusColor:   (s: PanelStatus)    => STATUS_COLOR_CLASS[s] ?? '',
    statusBg:      (s: PanelStatus)    => STATUS_BG_CLASS[s]    ?? '',
    severityColor: (s: AlertSeverity)  => SEVERITY_COLOR_CLASS[s] ?? '',
    chartColors:   CHART_COLORS,
  };
}

/* ══════════════════════════════════════════════════════════════
   RE-EXPORTS — design token helpers
   So components can import { statusColor, chartColors } from
   '@/hooks/useTheme' instead of two separate files.
   ══════════════════════════════════════════════════════════════ */

export {
  STATUS_COLOR_CLASS,
  STATUS_BG_CLASS,
  SEVERITY_COLOR_CLASS,
  CHART_COLORS,
};

/* ══════════════════════════════════════════════════════════════
   INLINE SCRIPT HELPER
   Paste this into app/layout.tsx <head> to prevent FOUC:
   <script dangerouslySetInnerHTML={{ __html: themeScript }} />
   ══════════════════════════════════════════════════════════════ */

export const themeScript = `
(function(){
  var s=localStorage.getItem('ssg-theme')||'dark';
  var t=s==='system'?(window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):s;
  document.documentElement.classList.add(t);
  document.documentElement.style.colorScheme=t;
})();
`.trim();
