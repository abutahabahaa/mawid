'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { dictionaries, type Dict, type Lang, type TKey } from '@/lib/i18n';
import type { Preferences } from '@/lib/types';

const DEFAULTS: Preferences = {
  theme: 'light', language: 'ar', fontSize: 'md', itemsPerPage: 10, emailNotifications: true,
};
const CACHE_KEY = 'mawid_prefs';

interface PrefsCtx {
  prefs: Preferences;
  dict: Dict;
  t: (key: TKey) => string;
  update: (patch: Partial<Preferences>, persist?: boolean) => Promise<void>;
  loadFromServer: () => Promise<void>;
}

const Ctx = createContext<PrefsCtx | null>(null);

// shared state: theme, language, font size
export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);

  useEffect(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) setPrefs({ ...DEFAULTS, ...JSON.parse(cached) });
    } catch { /* ignore corrupt cache */ }
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.dataset.theme = prefs.theme;
    html.dataset.fontSize = prefs.fontSize;
    html.lang = prefs.language;
    html.dir = prefs.language === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(prefs)); } catch { /* storage unavailable */ }
  }, [prefs]);

  const loadFromServer = useCallback(async () => {
    const p = await api.get<Preferences>('/preferences/me');
    setPrefs({ ...DEFAULTS, ...p });
  }, []);

  const update = useCallback(async (patch: Partial<Preferences>, persist = true) => {
    setPrefs((p) => ({ ...p, ...patch }));
    if (persist) await api.put('/preferences/me', patch);
  }, []);

  const value = useMemo<PrefsCtx>(() => {
    const dict = dictionaries[prefs.language as Lang] ?? dictionaries.ar;
    return { prefs, dict, t: (k) => dict[k] as string, update, loadFromServer };
  }, [prefs, update, loadFromServer]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePreferences() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider');
  return ctx;
}
