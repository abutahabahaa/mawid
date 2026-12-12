'use client';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '@/components/Badges';
import { DataTable, Pagination, Toolbar, type Column } from '@/components/DataTable';
import { ErrorState, PageHeader } from '@/components/PageHeader';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { api } from '@/lib/api';
import { fmtDate, fmtMoney } from '@/lib/format';
import type { Invoice } from '@/lib/types';

export default function InvoicesPage() {
  const { t, prefs } = usePreferences();
  const { hasRole } = useAuth();
  const router = useRouter();
  const list = useListQuery({ status: '', dateFrom: '', dateTo: '' }, { sortBy: 'issuedAt', sortOrder: 'DESC' });
  const { data, loading, error, reload } = useApi(() => api.page<Invoice>('/invoices', list.query), list.deps);
  const lang = prefs.language;

  const columns: Column<Invoice>[] = [
    { key: 'number', header: '#', sortKey: 'number', render: (i) => <strong dir="ltr">{i.number}</strong> },
    { key: 'issued', header: t('issued'), sortKey: 'issuedAt', render: (i) => fmtDate(i.issuedAt, lang) },
    ...(!hasRole('client') ? [{ key: 'client', header: t('client'), render: (i: Invoice) => i.client?.fullName }] : []),
    { key: 'service', header: t('service'), hideOnMobile: true, render: (i) => i.appointment?.service.name },
    { key: 'total', header: t('total'), sortKey: 'total', render: (i) => fmtMoney(i.total, i.currency, lang) },
    { key: 'status', header: t('status'), sortKey: 'status', render: (i) => <StatusBadge status={i.status} /> },
  ];

  return (
    <>
      <PageHeader title={t('invoices')} />
      <Toolbar>
        <input type="search" placeholder={t('search')} value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        <select value={list.filters.status} onChange={(e) => list.setFilter('status', e.target.value)} aria-label={t('status')}>
          <option value="">{t('status')}: {t('all')}</option>
          {(['unpaid', 'paid', 'void'] as const).map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </select>
        <input type="date" value={list.filters.dateFrom} onChange={(e) => list.setFilter('dateFrom', e.target.value)} aria-label={t('from')} />
        <input type="date" value={list.filters.dateTo} onChange={(e) => list.setFilter('dateTo', e.target.value)} aria-label={t('to')} />
      </Toolbar>
      {error ? <ErrorState message={error} onRetry={reload} /> : (
        <DataTable rows={data?.data ?? null} columns={columns} rowKey={(i) => i.id} loading={loading} sort={list.sort} onSort={list.toggleSort}
          onRowClick={(i) => router.push(`/invoices/${i.id}`)} />
      )}
      <Pagination meta={data?.meta} onPage={list.setPage} />
    </>
  );
}
