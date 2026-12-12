'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { StatusBadge } from '@/components/Badges';
import { ConfirmDialog } from '@/components/Modal';
import { ErrorState, Loading, PageHeader } from '@/components/PageHeader';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { api, ApiError } from '@/lib/api';
import { fmtDate, fmtDateTime, fmtMoney } from '@/lib/format';
import type { Invoice } from '@/lib/types';

export default function InvoiceDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { t, prefs } = usePreferences();
  const { hasRole } = useAuth();
  const toast = useToast();
  const { data: inv, loading, error, reload, setData } = useApi(() => api.get<Invoice>(`/invoices/${id}`), [id]);
  const [action, setAction] = useState<'pay' | 'void' | null>(null);
  const lang = prefs.language;

  if (loading) return <Loading text={t('loading')} />;
  if (error || !inv) return <ErrorState message={error ?? ''} onRetry={reload} />;
  const m = (v: number) => fmtMoney(v, inv.currency, lang);

  const run = async () => {
    try {
      setData({ ...inv, ...(await api.patch<Invoice>(`/invoices/${inv.id}/${action}`)) });
      toast.success(t('saved'));
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error'); } finally { setAction(null); }
  };

  return (
    <>
      <PageHeader title={`${t('invoice')} ${inv.number}`} subtitle={`${t('issued')}: ${fmtDate(inv.issuedAt, lang)}`} actions={<>
        <Link className="btn btn-ghost" href="/invoices">{t('back')}</Link>
        <button className="btn btn-ghost" onClick={() => api.download(`/invoices/${inv.id}/pdf`, `${inv.number}.pdf`)}>{t('downloadPdf')}</button>
        {hasRole('admin') && inv.status === 'unpaid' && <>
          <button className="btn btn-success" onClick={() => setAction('pay')}>{t('markPaid')}</button>
          <button className="btn btn-danger" onClick={() => setAction('void')}>{t('voidInvoice')}</button>
        </>}
      </>} />
      <div className="grid-2">
        <div className="card">
          <dl className="kv">
            <dt>{t('status')}</dt><dd><StatusBadge status={inv.status} /></dd>
            <dt>{t('client')}</dt><dd>{inv.client?.fullName}</dd>
            <dt>{t('service')}</dt><dd>{inv.appointment?.service.name}</dd>
            <dt>{t('provider')}</dt><dd>{inv.appointment?.provider.fullName}</dd>
            {inv.appointment && <><dt>{t('date')}</dt><dd><Link href={`/appointments/${inv.appointment.id}`}>{fmtDateTime(inv.appointment.startAt, lang)}</Link></dd></>}
            {inv.paidAt && <><dt>{t('paid')}</dt><dd>{fmtDateTime(inv.paidAt, lang)}</dd></>}
          </dl>
        </div>
        <div className="card">
          <h2>{t('total')}</h2>
          <p style={{ fontSize: '1.8rem', fontWeight: 700, margin: '12px 0 0' }}>{m(inv.total)}</p>
        </div>
      </div>
      <ConfirmDialog open={!!action} danger={action === 'void'} title={action === 'pay' ? t('markPaid') : t('voidInvoice')} message={t('confirmAction')}
        confirmLabel={t('confirm')} cancelLabel={t('cancel')} onCancel={() => setAction(null)} onConfirm={run} />
    </>
  );
}
