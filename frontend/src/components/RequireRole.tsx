'use client';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import type { Role } from '@/lib/types';

export function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { hasRole } = useAuth();
  const { t } = usePreferences();
  if (!hasRole(...roles)) return <div className="card state state-error">{t('forbidden')}</div>;
  return <>{children}</>;
}
