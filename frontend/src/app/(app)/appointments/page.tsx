'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { StatusBadge } from '@/components/Badges';
import { CsvImportDialog } from '@/components/CsvImportDialog';
import { DataTable, Pagination, Toolbar, type Column } from '@/components/DataTable';
import { ConfirmDialog } from '@/components/Modal';
import { ErrorState, PageHeader } from '@/components/PageHeader';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { api, ApiError } from '@/lib/api';
import { fmtDate, fmtTime } from '@/lib/format';
import type { Appointment, User } from '@/lib/types';

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;
const TEMPLATE = 'clientEmail,providerEmail,serviceName,date,time,notes\nahmad@example.com,sara@mawid.ps,استشارة عامة,2027-01-20,09:00,من الدفتر\n';

export default function AppointmentsPage() {
  const { t, prefs } = usePreferences();
  const { hasRole } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const list = useListQuery({ status: '', providerId: '', dateFrom: '', dateTo: '' }, { sortBy: 'startAt', sortOrder: 'DESC' });
  const { data, loading, error, reload } = useApi(() => api.page<Appointment>('/appointments', list.query), list.deps);
  const providers = useApi(() => (hasRole('admin') ? api.get<User[]>('/users/providers') : Promise.resolve([])));
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const canBulk = hasRole('admin', 'provider');
  const lang = prefs.language;

  const bulkCancel = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ cancelled: number[]; skipped: { id: number; reason: string }[] }>('/appointments/bulk-cancel', { ids: [...selected], reason });
      toast.success(`${t('cancelled')}: ${res.cancelled.length}`);
      if (res.skipped.length) toast.info(res.skipped.map((s) => `#${s.id}: ${s.reason}`).join(' · '));
      setSelected(new Set()); setConfirmOpen(false); setReason('');
      void reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Error', e instanceof ApiError ? e.errors : undefined);
    } finally { setBusy(false); }
  };

  const columns: Column<Appointment>[] = [
    { key: 'id', header: '#', render: (a) => a.id, hideOnMobile: true },
    { key: 'date', header: t('date'), sortKey: 'startAt', render: (a) => <><strong>{fmtDate(a.startAt, lang)}</strong> <span className="muted">{fmtTime(a.startAt, lang)}</span></> },
    { key: 'service', header: t('service'), render: (a) => a.service.name },
    ...(!hasRole('client') ? [{ key: 'client', header: t('client'), render: (a: Appointment) => a.client.fullName }] : []),
    ...(!hasRole('provider') ? [{ key: 'provider', header: t('provider'), render: (a: Appointment) => a.provider.fullName }] : []),
    { key: 'status', header: t('status'), sortKey: 'status', render: (a) => <StatusBadge status={a.status} /> },
    { key: 'invoice', header: t('invoice'), hideOnMobile: true, render: (a) => a.invoice ? <StatusBadge status={a.invoice.status} /> : '—' },
  ];

  return (
    <>
      <PageHeader title={t('appointments')} actions={<>
        {hasRole('admin') && <button className="btn btn-ghost" onClick={() => setImportOpen(true)}>{t('bulkImport')}</button>}
        {hasRole('admin', 'client') && <Link className="btn btn-primary" href="/appointments/new">{t('book')}</Link>}
      </>} />

      <Toolbar>
        <input type="search" placeholder={t('search')} value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        <select value={list.filters.status} onChange={(e) => list.setFilter('status', e.target.value)} aria-label={t('status')}>
          <option value="">{t('status')}: {t('all')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </select>
        {hasRole('admin') && (
          <select value={list.filters.providerId} onChange={(e) => list.setFilter('providerId', e.target.value)} aria-label={t('provider')}>
            <option value="">{t('provider')}: {t('all')}</option>
            {providers.data?.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
          </select>
        )}
        <input type="date" value={list.filters.dateFrom} onChange={(e) => list.setFilter('dateFrom', e.target.value)} aria-label={t('from')} title={t('from')} />
        <input type="date" value={list.filters.dateTo} onChange={(e) => list.setFilter('dateTo', e.target.value)} aria-label={t('to')} title={t('to')} />
      </Toolbar>

      {canBulk && selected.size > 0 && (
        <div className="bulk-bar">
          <strong>{selected.size} {t('selected')}</strong>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmOpen(true)}>{t('cancelSelected')}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set())}>{t('close')}</button>
        </div>
      )}

      {error ? <ErrorState message={error} onRetry={reload} /> : (
        <DataTable
          rows={data?.data ?? null} columns={columns} rowKey={(a) => a.id} loading={loading}
          sort={list.sort} onSort={list.toggleSort}
          selectable={canBulk ? (a) => a.status === 'pending' || a.status === 'confirmed' : undefined}
          selected={canBulk ? selected : undefined} onSelect={canBulk ? setSelected : undefined}
          onRowClick={(a) => router.push(`/appointments/${a.id}`)}
        />
      )}
      <Pagination meta={data?.meta} onPage={list.setPage} />

      <ConfirmDialog
        open={confirmOpen} danger busy={busy} title={t('cancelSelected')}
        message={`${t('confirmAction')} (${selected.size})`} confirmLabel={t('confirm')} cancelLabel={t('close')}
        onCancel={() => setConfirmOpen(false)} onConfirm={bulkCancel}
      >
        <div className="field mt"><label>{t('reason')}</label><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="…" /></div>
      </ConfirmDialog>

      <CsvImportDialog open={importOpen} onClose={() => setImportOpen(false)} endpoint="/appointments/bulk-import"
        template={TEMPLATE} templateName="appointments-template.csv" onDone={reload} />
    </>
  );
}
