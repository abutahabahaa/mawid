'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '@/lib/api';
import type { Role, User } from '@/lib/types';
import { usePreferences } from './PreferencesContext';

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { fullName: string; email: string; password: string; phone?: string }) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
}

const Ctx = createContext<AuthCtx | null>(null);

// shared state: the logged-in user
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { loadFromServer } = usePreferences();

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) { setUser(null); setLoading(false); return; }
    try {
      setUser(await api.get<User>('/auth/me'));
      await loadFromServer().catch(() => undefined);
    } catch {
      tokenStore.clear();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [loadFromServer]);

  useEffect(() => { void refresh(); }, [refresh]);

  const handleToken = useCallback(async (res: { accessToken: string; user: User }) => {
    tokenStore.set(res.accessToken);
    setUser(res.user);
    await loadFromServer().catch(() => undefined);
  }, [loadFromServer]);

  const value = useMemo<AuthCtx>(() => ({
    user,
    loading,
    refresh,
    login: async (email, password) => handleToken(await api.post('/auth/login', { email, password })),
    register: async (data) => handleToken(await api.post('/auth/register', data)),
    logout: () => { tokenStore.clear(); setUser(null); window.location.href = '/login'; },
    hasRole: (...roles) => !!user && roles.includes(user.role),
  }), [user, loading, refresh, handleToken]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
