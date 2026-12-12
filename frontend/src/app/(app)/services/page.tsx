'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CsvImportDialog } from '@/components/CsvImportDialog';
import { DataTable, Pagination, Toolbar, type Column } from '@/components/DataTable';
import { FormField } from '@/components/FormField';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { ErrorState, PageHeader } from '@/components/PageHeader';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { api, ApiError } from '@/lib/api';
import { fmtMoney } from '@/lib/format';
import type { Service } from '@/lib/types';
import { serviceSchema } from '@/lib/validation';

const TEMPLATE = 'name,category,durationMinutes,price,description\nصورة أشعة للأسنان,أسنان,15,60,صورة بانوراما\nفحص النظر,طب عام,20,45,\n';

export default function ServicesPage() {
  const { t, prefs } = usePreferences();
  const { hasRole, user, refresh } = useAuth();
  const toast = useToast();
  const isAdmin = hasRole('admin');
  const isProvider = hasRole('provider');
  const myIds = new Set(user?.services?.map((s) => s.id) ?? []);
  const [savingId, setSavingId] = useState<number | null>(null);

  const toggleMine = async (s: Service) => {
    const next = new Set(myIds);
    if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
    setSavingId(s.id);
    try {
      await api.put('/users/me/services', { serviceIds: [...next] });
      await refresh();
      toast.success(`${t('saved')}: ${s.name}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Error');
    } finally {
      setSavingId(null);
    }
  };
  const list = useListQuery({ category: '', isActive: isAdmin ? '' : 'true' }, { sortBy: 'name', sortOrder: 'ASC' });
  const { data, loading, error, reload } = useApi(() => api.page<Service>('/services', list.query), list.deps);
  const categories = useApi(() => api.get<string[]>('/services/categories'));
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const remove = async () => {
    if (!deleting) return;
    try {
      const r = await api.delete<{ deleted: boolean; reason?: string }>(`/services/${deleting.id}`);
      toast.success(r.deleted ? t('saved') : `${t('inactive')}: ${r.reason}`);
      setDeleting(null); void reload();
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error'); }
  };

  const columns: Column<Service>[] = [
    ...(isProvider ? [{
      key: 'mine', header: t('iOffer'), render: (s: Service) => (
        <label className="check">
          <input type="checkbox" checked={myIds.has(s.id)} disabled={savingId !== null} onChange={() => toggleMine(s)} aria-label={`${t('iOffer')}: ${s.name}`} />
          {savingId === s.id ? '…' : myIds.has(s.id) ? t('yes') : t('no')}
        </label>
      ),
    }] : []),
    { key: 'name', header: t('service'), sortKey: 'name', render: (s) => <><strong>{s.name}</strong>{s.description && <div className="muted hide-mobile" style={{ fontSize: '.82rem' }}>{s.description}</div>}</> },
    { key: 'category', header: t('category'), sortKey: 'category', render: (s) => s.category },
    { key: 'duration', header: t('duration'), sortKey: 'durationMinutes', render: (s) => `${s.durationMinutes} ${t('minutes')}` },
    { key: 'price', header: t('price'), sortKey: 'price', render: (s) => fmtMoney(s.price, 'ILS', prefs.language) },
    ...(isAdmin ? [
      { key: 'active', header: t('status'), render: (s: Service) => <span className={`badge badge-${s.isActive}`}>{s.isActive ? t('active') : t('inactive')}</span> },
      { key: 'actions', header: t('actions'), render: (s: Service) => (
        <div className="row">
          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(s)}>{t('edit')}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setDeleting(s)}>{t('delete')}</button>
        </div>
      ) },
    ] : []),
  ];

  return (
    <>
      <PageHeader title={t('services')} subtitle={isProvider ? t('myServicesHint') : undefined} actions={isAdmin && <>
        <button className="btn btn-ghost" onClick={() => setImportOpen(true)}>{t('bulkImport')}</button>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>{t('newService')}</button>
      </>} />
      <Toolbar>
        <input type="search" placeholder={t('search')} value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        <select value={list.filters.category} onChange={(e) => list.setFilter('category', e.target.value)} aria-label={t('category')}>
          <option value="">{t('category')}: {t('all')}</option>
          {categories.data?.map((c) => <option key={c}>{c}</option>)}
        </select>
        {isAdmin && (
          <select value={list.filters.isActive} onChange={(e) => list.setFilter('isActive', e.target.value)} aria-label={t('status')}>
            <option value="">{t('status')}: {t('all')}</option>
            <option value="true">{t('active')}</option>
            <option value="false">{t('inactive')}</option>
          </select>
        )}
      </Toolbar>
      {error ? <ErrorState message={error} onRetry={reload} /> : (
        <DataTable rows={data?.data ?? null} columns={columns} rowKey={(s) => s.id} loading={loading} sort={list.sort} onSort={list.toggleSort} />
      )}
      <Pagination meta={data?.meta} onPage={list.setPage} />

      {editing && <ServiceForm service={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void reload(); void categories.reload(); }} />}
      <ConfirmDialog open={!!deleting} danger title={t('delete')} message={`${t('confirmAction')} "${deleting?.name}"`}
        confirmLabel={t('delete')} cancelLabel={t('cancel')} onCancel={() => setDeleting(null)} onConfirm={remove} />
      <CsvImportDialog open={importOpen} onClose={() => setImportOpen(false)} endpoint="/services/bulk-import"
        template={TEMPLATE} templateName="services-template.csv" onDone={() => { void reload(); void categories.reload(); }} />
    </>
  );
}

function ServiceForm({ service, onClose, onSaved }: { service: Service | null; onClose: () => void; onSaved: () => void }) {
  const { t, dict } = usePreferences();
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(serviceSchema(dict)),
    defaultValues: {
      name: service?.name ?? '', category: service?.category ?? 'طب عام', description: service?.description ?? '',
      durationMinutes: service?.durationMinutes ?? 30, price: service?.price ?? 0, isActive: service?.isActive ?? true,
    },
  });
  const onSubmit = handleSubmit(async (v) => {
    try {
      if (service) await api.patch(`/services/${service.id}`, v); else await api.post('/services', v);
      toast.success(t('saved'));
      onSaved();
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error', e instanceof ApiError ? e.errors : undefined); }
  });
  return (
    <Modal open title={service ? t('editService') : t('newService')} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
      <button className="btn btn-primary" onClick={onSubmit} disabled={isSubmitting}>{t('save')}</button>
    </>}>
      <form className="form-grid" onSubmit={onSubmit} noValidate>
        <div className="full"><FormField label={t('service')} error={errors.name?.message}><input {...register('name')} /></FormField></div>
        <FormField label={t('category')} error={errors.category?.message}><input {...register('category')} /></FormField>
        <FormField label={`${t('duration')} (${t('minutes')})`} error={errors.durationMinutes?.message}><input type="number" min={5} max={480} {...register('durationMinutes')} /></FormField>
        <FormField label={`${t('price')} (ILS)`} error={errors.price?.message}><input type="number" min={0} step="0.5" {...register('price')} /></FormField>
        <label className="check"><input type="checkbox" {...register('isActive')} /> {t('active')}</label>
        <div className="full"><FormField label={t('description')} error={errors.description?.message}><textarea rows={3} {...register('description')} /></FormField></div>
      </form>
    </Modal>
  );
}
