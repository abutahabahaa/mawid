'use client';
import { DataTable, Pagination, Toolbar, type Column } from '@/components/DataTable';
import { ErrorState, PageHeader } from '@/components/PageHeader';
import { RequireRole } from '@/components/RequireRole';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { api } from '@/lib/api';
import { fmtDateTime } from '@/lib/format';

interface Log { _id: string; action: string; userEmail?: string; role?: string; method?: string; path?: string; entityId?: string; createdAt: string; details?: unknown }

function AuditLog() {
  const { t, prefs } = usePreferences();
  const list = useListQuery({ action: '' });
  const { data, loading, error, reload } = useApi(() => api.page<Log>('/audit-logs', list.query), list.deps);
  const actions = useApi(() => api.get<string[]>('/audit-logs/actions'));

  const columns: Column<Log>[] = [
    { key: 'time', header: t('date'), render: (l) => fmtDateTime(l.createdAt, prefs.language) },
    { key: 'action', header: t('action'), render: (l) => <code>{l.action}</code> },
    { key: 'user', header: t('user'), render: (l) => <span dir="ltr">{l.userEmail ?? '—'}</span> },
    { key: 'req', header: 'HTTP', hideOnMobile: true, render: (l) => <code dir="ltr">{l.method} {l.path}</code> },
    { key: 'entity', header: '#', hideOnMobile: true, render: (l) => l.entityId ?? '—' },
  ];

  return (
    <>
      <PageHeader title={t('audit')} subtitle="MongoDB · audit_logs" />
      <Toolbar>
        <input type="search" placeholder={t('search')} value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        <select value={list.filters.action} onChange={(e) => list.setFilter('action', e.target.value)} aria-label={t('action')}>
          <option value="">{t('action')}: {t('all')}</option>
          {actions.data?.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select value={list.sort.sortOrder} onChange={() => list.toggleSort('createdAt')} aria-label={t('sortBy')}>
          <option value="DESC">{t('newest')}</option><option value="ASC">{t('oldest')}</option>
        </select>
      </Toolbar>
      {error ? <ErrorState message={error} onRetry={reload} /> : <DataTable rows={data?.data ?? null} columns={columns} rowKey={(l) => l._id} loading={loading} />}
      <Pagination meta={data?.meta} onPage={list.setPage} />
    </>
  );
}

export default function AuditPage() {
  return <RequireRole roles={['admin']}><AuditLog /></RequireRole>;
}
