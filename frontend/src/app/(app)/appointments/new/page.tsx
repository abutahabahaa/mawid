'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ClientPicker } from '@/components/ClientPicker';
import { RequireRole } from '@/components/RequireRole';
import { ErrorState, Loading, PageHeader } from '@/components/PageHeader';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { api, ApiError } from '@/lib/api';
import { fmtMoney, ymd } from '@/lib/format';
import type { Appointment, Service, User } from '@/lib/types';

interface Hijri { day: number; monthAr: string; monthEn: string; year: number }
interface Slots {
  date: string;
  workingHours: string[];
  slots: { start: string; label: string }[];
  hijri: Hijri | null;
  closed: 'eid_fitr' | 'eid_adha' | null;
}

function BookingWizard() {
  const { t, prefs } = usePreferences();
  const { hasRole } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [providerId, setProviderId] = useState<number | null>(null);
  const [date, setDate] = useState(ymd(1));
  const [slot, setSlot] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [client, setClient] = useState<User | null>(null);
  const clientId = client ? String(client.id) : '';
  const [busy, setBusy] = useState(false);
  const lang = prefs.language;

  const services = useApi(() => api.page<Service>('/services', { isActive: true, limit: 100, sortBy: 'name', sortOrder: 'ASC' }));
  const providers = useApi(() => (serviceId ? api.get<User[]>('/users/providers', { serviceId }) : Promise.resolve([] as User[])), [serviceId]);
  const slots = useApi(() => (serviceId && providerId ? api.get<Slots>('/appointments/slots', { serviceId, providerId, date }) : Promise.resolve(null)), [serviceId, providerId, date]);

  useEffect(() => { setProviderId(null); setSlot(null); }, [serviceId]);
  useEffect(() => { setSlot(null); }, [providerId, date]);

  const step = !serviceId ? 1 : !providerId ? 2 : !slot ? 3 : 4;
  const selectedService = services.data?.data.find((s) => s.id === serviceId);

  const book = async () => {
    if (!serviceId || !providerId || !slot) return;
    if (hasRole('admin') && !clientId) { toast.error(t('client') + ': ' + t('required')); return; }
    setBusy(true);
    try {
      const appt = await api.post<Appointment>('/appointments', { serviceId, providerId, startAt: slot, notes: notes || undefined, clientId: clientId ? Number(clientId) : undefined });
      toast.success(t('bookingDone'));
      router.push(`/appointments/${appt.id}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Error', e instanceof ApiError ? e.errors : undefined);
      void slots.reload();
    } finally { setBusy(false); }
  };

  if (services.loading) return <Loading text={t('loading')} />;
  if (services.error) return <ErrorState message={services.error} onRetry={services.reload} />;

  return (
    <>
      <PageHeader title={t('book')} />
      <div className="steps">
        {[t('chooseService'), t('chooseProvider'), t('chooseTime'), t('confirm')].map((s, i) => <span key={s} className={step > i ? 'on' : ''}>{i + 1}. {s}</span>)}
      </div>

      <div className="stack">
        {hasRole('admin') && <ClientPicker value={client} onChange={setClient} />}

        <section className="card">
          <h2>1. {t('chooseService')}</h2>
          <div className="choice-grid mt">
            {services.data?.data.map((s) => (
              <button key={s.id} type="button" className={`choice ${serviceId === s.id ? 'selected' : ''}`} onClick={() => setServiceId(s.id)}>
                <strong>{s.name}</strong>
                <span className="muted">{s.category} · {s.durationMinutes} {t('minutes')}</span>
                <span>{fmtMoney(s.price, 'ILS', lang)}</span>
              </button>
            ))}
          </div>
        </section>

        {serviceId && (
          <section className="card">
            <h2>2. {t('chooseProvider')}</h2>
            {providers.loading ? <Loading /> : providers.data?.length === 0 ? <div className="state">{t('noData')}</div> : (
              <div className="choice-grid mt">
                {providers.data?.map((p) => (
                  <button key={p.id} type="button" className={`choice ${providerId === p.id ? 'selected' : ''}`} onClick={() => setProviderId(p.id)}>
                    <strong>{p.fullName}</strong><span className="muted">{p.specialty}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {providerId && (
          <section className="card">
            <h2>3. {t('chooseDate')} / {t('chooseTime')}</h2>
            <div className="row mt">
              <input type="date" value={date} min={ymd(0)} onChange={(e) => setDate(e.target.value)} style={{ maxWidth: 220 }} />
              {slots.data?.hijri && (
                <span className="muted">{t('hijriDate')}: {slots.data.hijri.day} {lang === 'ar' ? slots.data.hijri.monthAr : slots.data.hijri.monthEn} {slots.data.hijri.year}</span>
              )}
              {slots.data?.workingHours.length ? <span className="muted">{t('workingHours')}: {slots.data.workingHours.join(' , ')}</span> : null}
            </div>
            <div className="mt">
              {slots.loading ? <Loading /> : slots.error ? <ErrorState message={slots.error} /> : slots.data?.closed ? (
                <div className="state state-error">{t(slots.data.closed === 'eid_fitr' ? 'closedEidFitr' : 'closedEidAdha')}</div>
              ) : slots.data?.slots.length === 0 ? (
                <div className="state">{t('noSlots')}</div>
              ) : (
                <div className="slots">
                  {slots.data?.slots.map((s) => (
                    <button key={s.start} type="button" className={`slot ${slot === s.start ? 'selected' : ''}`} onClick={() => setSlot(s.start)}>{s.label}</button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {slot && selectedService && (
          <section className="card">
            <h2>4. {t('confirm')}</h2>
            <dl className="kv mt">
              <dt>{t('service')}</dt><dd>{selectedService.name}</dd>
              <dt>{t('duration')}</dt><dd>{selectedService.durationMinutes} {t('minutes')}</dd>
              <dt>{t('price')}</dt><dd>{fmtMoney(selectedService.price, 'ILS', lang)}</dd>
            </dl>
            <div className="field mt"><label>{t('notes')}</label><textarea rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            <button className="btn btn-primary btn-block mt" onClick={book} disabled={busy}>{busy ? t('loading') : t('confirm')}</button>
          </section>
        )}
      </div>
    </>
  );
}

export default function NewAppointmentPage() {
  return <RequireRole roles={['admin', 'client']}><BookingWizard /></RequireRole>;
}
