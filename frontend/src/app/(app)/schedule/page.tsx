'use client';
import { useEffect, useState } from 'react';
import { ErrorState, Loading, PageHeader } from '@/components/PageHeader';
import { RequireRole } from '@/components/RequireRole';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { api, ApiError } from '@/lib/api';
import type { Availability, User } from '@/lib/types';

type Shift = { dayOfWeek: number; startTime: string; endTime: string };
const WEEK = [6, 0, 1, 2, 3, 4, 5];

function ScheduleEditor() {
  const { t, dict } = usePreferences();
  const { user, hasRole } = useAuth();
  const toast = useToast();
  const providers = useApi(() => (hasRole('admin') ? api.get<User[]>('/users/providers') : Promise.resolve([] as User[])));
  const [providerId, setProviderId] = useState<number | null>(hasRole('provider') ? user!.id : null);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [saving, setSaving] = useState(false);
  const current = useApi(() => (providerId ? api.get<Availability[]>(`/schedules/provider/${providerId}`) : Promise.resolve([])), [providerId]);

  useEffect(() => { if (!providerId && providers.data?.length) setProviderId(providers.data[0].id); }, [providers.data, providerId]);
  useEffect(() => { if (current.data) setShifts(current.data.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime }))); }, [current.data]);

  const set = (i: number, patch: Partial<Shift>) => setShifts((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = async () => {
    if (!providerId) return;
    setSaving(true);
    try {
      await api.put(`/schedules/provider/${providerId}`, { slots: shifts });
      toast.success(t('saved'));
      void current.reload();
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error', e instanceof ApiError ? e.errors : undefined); } finally { setSaving(false); }
  };

  return (
    <>
      <PageHeader title={t('weeklyHours')} actions={<button className="btn btn-primary" onClick={save} disabled={saving || !providerId}>{saving ? '…' : t('save')}</button>} />
      {hasRole('admin') && (
        <div className="card field" style={{ marginBottom: 16 }}>
          <label>{t('provider')}</label>
          <select value={providerId ?? ''} onChange={(e) => setProviderId(Number(e.target.value))}>
            {providers.data?.map((p) => <option key={p.id} value={p.id}>{p.fullName} — {p.specialty}</option>)}
          </select>
        </div>
      )}
      {current.loading ? <Loading /> : current.error ? <ErrorState message={current.error} /> : (
        <div className="stack">
          {WEEK.map((day) => (
            <div key={day} className="card">
              <div className="card-title">
                <h3>{dict.days[day]}</h3>
                <button className="btn btn-ghost btn-sm" onClick={() => setShifts((s) => [...s, { dayOfWeek: day, startTime: '09:00', endTime: '13:00' }])}>{t('addShift')}</button>
              </div>
              {shifts.map((s, i) => s.dayOfWeek !== day ? null : (
                <div key={i} className="row" style={{ marginBottom: 8 }}>
                  <input type="time" value={s.startTime} onChange={(e) => set(i, { startTime: e.target.value })} style={{ maxWidth: 150 }} aria-label={t('from')} />
                  <span>-</span>
                  <input type="time" value={s.endTime} onChange={(e) => set(i, { endTime: e.target.value })} style={{ maxWidth: 150 }} aria-label={t('to')} />
                  <button className="icon-btn" onClick={() => setShifts((all) => all.filter((_, j) => j !== i))} aria-label={t('delete')}>✕</button>
                  {s.startTime >= s.endTime && <span className="field-msg">!</span>}
                </div>
              ))}
              {!shifts.some((s) => s.dayOfWeek === day) && <span className="muted">—</span>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function SchedulePage() {
  return <RequireRole roles={['admin', 'provider']}><ScheduleEditor /></RequireRole>;
}
