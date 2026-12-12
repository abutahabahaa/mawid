'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { RoleBadge } from '@/components/Badges';
import { DataTable, Pagination, Toolbar, type Column } from '@/components/DataTable';
import { FormField } from '@/components/FormField';
import { ConfirmDialog, Modal } from '@/components/Modal';
import { ErrorState, PageHeader } from '@/components/PageHeader';
import { RequireRole } from '@/components/RequireRole';
import { useToast } from '@/components/Toast';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { api, ApiError } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import type { Service, User } from '@/lib/types';
import { userSchema } from '@/lib/validation';

function UsersAdmin() {
  const { t, prefs } = usePreferences();
  const toast = useToast();
  const list = useListQuery({ role: '', isActive: '' }, { sortBy: 'createdAt', sortOrder: 'DESC' });
  const { data, loading, error, reload } = useApi(() => api.page<User>('/users', list.query), list.deps);
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);

  const remove = async () => {
    try { await api.delete(`/users/${deleting!.id}`); toast.success(t('saved')); setDeleting(null); void reload(); }
    catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error'); setDeleting(null); }
  };

  const columns: Column<User>[] = [
    { key: 'name', header: t('fullName'), sortKey: 'fullName', render: (u) => <><strong>{u.fullName}</strong>{u.specialty && <div className="muted" style={{ fontSize: '.8rem' }}>{u.specialty}</div>}</> },
    { key: 'email', header: t('email'), sortKey: 'email', render: (u) => <span dir="ltr">{u.email}</span> },
    { key: 'phone', header: t('phone'), hideOnMobile: true, render: (u) => <span dir="ltr">{u.phone ?? '—'}</span> },
    { key: 'role', header: t('role'), sortKey: 'role', render: (u) => <RoleBadge role={u.role} /> },
    { key: 'active', header: t('status'), render: (u) => <span className={`badge badge-${u.isActive}`}>{u.isActive ? t('active') : t('inactive')}</span> },
    { key: 'created', header: t('date'), sortKey: 'createdAt', hideOnMobile: true, render: (u) => fmtDate(u.createdAt, prefs.language) },
    { key: 'actions', header: t('actions'), render: (u) => (
      <div className="row">
        <button className="btn btn-ghost btn-sm" onClick={() => setEditing(u)}>{t('edit')}</button>
        <button className="btn btn-ghost btn-sm" onClick={() => setDeleting(u)}>{t('delete')}</button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title={t('users')} actions={<button className="btn btn-primary" onClick={() => setEditing('new')}>{t('newUser')}</button>} />
      <Toolbar>
        <input type="search" placeholder={t('search')} value={list.search} onChange={(e) => list.setSearch(e.target.value)} />
        <select value={list.filters.role} onChange={(e) => list.setFilter('role', e.target.value)} aria-label={t('role')}>
          <option value="">{t('role')}: {t('all')}</option>
          <option value="admin">{t('admin')}</option><option value="provider">{t('providerRole')}</option><option value="client">{t('clientRole')}</option>
        </select>
        <select value={list.filters.isActive} onChange={(e) => list.setFilter('isActive', e.target.value)} aria-label={t('status')}>
          <option value="">{t('status')}: {t('all')}</option><option value="true">{t('active')}</option><option value="false">{t('inactive')}</option>
        </select>
      </Toolbar>
      {error ? <ErrorState message={error} onRetry={reload} /> : <DataTable rows={data?.data ?? null} columns={columns} rowKey={(u) => u.id} loading={loading} sort={list.sort} onSort={list.toggleSort} />}
      <Pagination meta={data?.meta} onPage={list.setPage} />
      {editing && <UserForm user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void reload(); }} />}
      <ConfirmDialog open={!!deleting} danger title={t('delete')} message={`${t('confirmAction')} "${deleting?.fullName}"`}
        confirmLabel={t('delete')} cancelLabel={t('cancel')} onCancel={() => setDeleting(null)} onConfirm={remove} />
    </>
  );
}

function UserForm({ user, onClose, onSaved }: { user: User | null; onClose: () => void; onSaved: () => void }) {
  const { t, dict } = usePreferences();
  const toast = useToast();
  const services = useApi(() => api.page<Service>('/services', { limit: 100, isActive: true, sortBy: 'name', sortOrder: 'ASC' }));
  const full = useApi(() => (user ? api.get<User>(`/users/${user.id}`) : Promise.resolve(null)));
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(userSchema(dict, !user)),
    values: {
      fullName: user?.fullName ?? '', email: user?.email ?? '', phone: user?.phone ?? '', password: '',
      role: user?.role ?? 'client', specialty: user?.specialty ?? '', isActive: user?.isActive ?? true,
      serviceIds: full.data?.services?.map((s) => s.id) ?? [],
    },
  });
  const role = watch('role');
  const serviceIds = watch('serviceIds');

  const onSubmit = handleSubmit(async (v) => {
    const body = { ...v, phone: v.phone || undefined, specialty: v.role === 'provider' ? v.specialty || undefined : undefined, serviceIds: v.role === 'provider' ? v.serviceIds : undefined };
    try {
      if (user) { const { password, ...rest } = body; await api.patch(`/users/${user.id}`, rest); }
      else { const { isActive, ...rest } = body; await api.post('/users', rest); }
      toast.success(t('saved')); onSaved();
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error', e instanceof ApiError ? e.errors : undefined); }
  });

  return (
    <Modal open wide title={user ? t('editUser') : t('newUser')} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
      <button className="btn btn-primary" onClick={onSubmit} disabled={isSubmitting}>{t('save')}</button>
    </>}>
      <form className="form-grid" onSubmit={onSubmit} noValidate>
        <FormField label={t('fullName')} error={errors.fullName?.message}><input {...register('fullName')} /></FormField>
        <FormField label={t('email')} error={errors.email?.message}><input type="email" dir="ltr" {...register('email')} /></FormField>
        <FormField label={t('phone')} error={errors.phone?.message}><input dir="ltr" {...register('phone')} /></FormField>
        {!user && <FormField label={t('password')} error={errors.password?.message} hint={t('passwordRule')}><input type="password" {...register('password')} /></FormField>}
        <FormField label={t('role')}><select {...register('role')}>
          <option value="client">{t('clientRole')}</option><option value="provider">{t('providerRole')}</option><option value="admin">{t('admin')}</option>
        </select></FormField>
        {user && <label className="check"><input type="checkbox" {...register('isActive')} /> {t('active')}</label>}
        {role === 'provider' && <>
          <FormField label={t('specialty')}><input {...register('specialty')} /></FormField>
          <div className="full field">
            <label>{t('services')}</label>
            <div className="choice-grid">
              {services.data?.data.map((s) => (
                <label key={s.id} className="check">
                  <input type="checkbox" checked={serviceIds.includes(s.id)}
                    onChange={(e) => setValue('serviceIds', e.target.checked ? [...serviceIds, s.id] : serviceIds.filter((x) => x !== s.id))} />
                  {s.name}
                </label>
              ))}
            </div>
          </div>
        </>}
      </form>
    </Modal>
  );
}

export default function UsersPage() {
  return <RequireRole roles={['admin']}><UsersAdmin /></RequireRole>;
}
