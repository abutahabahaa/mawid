'use client';
import { usePreferences } from '@/context/PreferencesContext';
import type { TKey } from '@/lib/i18n';

export function StatusBadge({ status }: { status: string }) {
  const { t } = usePreferences();
  return <span className={`badge badge-${status}`}>{t(status as TKey) ?? status}</span>;
}

export function RoleBadge({ role }: { role: string }) {
  const { t } = usePreferences();
  const key = (role === 'admin' ? 'admin' : role === 'provider' ? 'providerRole' : 'clientRole') as TKey;
  return <span className={`badge badge-role-${role}`}>{t(key)}</span>;
}
