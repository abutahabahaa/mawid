'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { StatusBadge } from '@/components/Badges';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { ErrorState, Loading, PageHeader } from '@/components/PageHeader';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { api, ApiError } from '@/lib/api';
import { fmtDateTime, fmtMoney, ymd } from '@/lib/format';
import type { TKey } from '@/lib/i18n';
import type { Appointment, AppointmentStatus } from '@/lib/types';

export default function AppointmentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { t, prefs } = usePreferences();
  const { user, hasRole } = useAuth();
  const toast = useToast();
  const { data: a, loading, error, reload, setData } = useApi(() => api.get<Appointment>(`/appointments/${id}`), [id]);
  const [pending, setPending] = useState<AppointmentStatus | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [resOpen, setResOpen] = useState(false);
  const [resDate, setResDate] = useState(ymd(1));
  const slots = useApi(() => (resOpen && a ? api.get<{ slots: { start: string; label: string }[] }>('/appointments/slots', { providerId: a.provider.id, serviceId: a.service.id, date: resDate }) : Promise.resolve(null)), [resOpen, resDate]);
  const lang = prefs.language;

  if (loading) return <Loading text={t('loading')} />;
  if (error || !a) return <ErrorState message={error ?? ''} onRetry={reload} />;

  const active = a.status === 'pending' || a.status === 'confirmed';
  const started = new Date(a.startAt).getTime() <= Date.now();
  const staff = hasRole('admin') || (hasRole('provider') && a.provider.id === user?.id);
  const actions: { status: AppointmentStatus; label: TKey; cls: string }[] = [];
  if (staff && a.status === 'pending') actions.push({ status: 'confirmed', label: 'markConfirmed', cls: 'btn-primary' });
  if (staff && a.status === 'confirmed' && started) actions.push({ status: 'completed', label: 'markCompleted', cls: 'btn-success' }, { status: 'no_show', label: 'markNoShow', cls: 'btn-ghost' });
  if (active) actions.push({ status: 'cancelled', label: 'cancelAppointment', cls: 'btn-danger' });

  const changeStatus = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      setData(await api.patch<Appointment>(`/appointments/${a.id}/status`, { status: pending, reason: reason || undefined }));
      toast.success(t('saved'));
      setPending(null); setReason('');
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error'); } finally { setBusy(false); }
  };

  const reschedule = async (startAt: string) => {
    setBusy(true);
    try {
      setData(await api.patch<Appointment>(`/appointments/${a.id}/reschedule`, { startAt }));
      toast.success(t('saved'));
      setResOpen(false);
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error'); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title={`${t('appointments')} #${a.id}`} subtitle={fmtDateTime(a.startAt, lang)}
        actions={<Link className="btn btn-ghost" href="/appointments">{t('back')}</Link>} />
      <div className="grid-2">
        <div className="card">
          <dl className="kv">
            <dt>{t('status')}</dt><dd><StatusBadge status={a.status} /></dd>
            <dt>{t('service')}</dt><dd>{a.service.name} ({a.service.durationMinutes} {t('minutes')})</dd>
            <dt>{t('provider')}</dt><dd>{a.provider.fullName} <span className="muted">{a.provider.specialty}</span></dd>
            <dt>{t('client')}</dt><dd>{a.client.fullName} <span className="muted">{a.client.phone}</span></dd>
            <dt>{t('date')}</dt><dd>{fmtDateTime(a.startAt, lang)}</dd>
            {a.notes && <><dt>{t('notes')}</dt><dd>{a.notes}</dd></>}
            {a.cancelReason && <><dt>{t('reason')}</dt><dd>{a.cancelReason}</dd></>}
          </dl>
          <div className="row mt">
            {actions.map((x) => <button key={x.status} className={`btn ${x.cls}`} onClick={() => setPending(x.status)}>{t(x.label)}</button>)}
            {active && <button className="btn btn-ghost" onClick={() => setResOpen(true)}>{t('reschedule')}</button>}
          </div>
        </div>
        <div className="card">
          <h2>{t('invoice')}</h2>
          {a.invoice ? (
            <div className="stack mt">
              <dl className="kv">
                <dt>#</dt><dd>{a.invoice.number}</dd>
                <dt>{t('total')}</dt><dd>{fmtMoney(a.invoice.total, a.invoice.currency, lang)}</dd>
                <dt>{t('status')}</dt><dd><StatusBadge status={a.invoice.status} /></dd>
              </dl>
              <Link className="btn btn-ghost" href={`/invoices/${a.invoice.id}`}>{t('view')}</Link>
            </div>
          ) : <p className="muted">—</p>}
        </div>
      </div>

      <ConfirmDialog open={!!pending} busy={busy} danger={pending === 'cancelled'} title={pending ? t(pending as TKey) : ''}
        message={t('confirmAction')} confirmLabel={t('confirm')} cancelLabel={t('close')} onCancel={() => setPending(null)} onConfirm={changeStatus}>
        {pending === 'cancelled' && <div className="field mt"><label>{t('reason')}</label><input value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
      </ConfirmDialog>

      <Modal open={resOpen} title={t('reschedule')} onClose={() => setResOpen(false)}>
        <div className="stack">
          <input type="date" value={resDate} min={ymd(0)} onChange={(e) => setResDate(e.target.value)} />
          {slots.loading ? <Loading /> : slots.data?.slots.length ? (
            <div className="slots">{slots.data.slots.map((s) => <button key={s.start} className="slot" disabled={busy} onClick={() => reschedule(s.start)}>{s.label}</button>)}</div>
          ) : <div className="state">{t('noSlots')}</div>}
        </div>
      </Modal>
    </>
  );
}
