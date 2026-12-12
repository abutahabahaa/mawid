'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { api, ApiError } from '@/lib/api';
import type { TKey } from '@/lib/i18n';
import type { User } from '@/lib/types';
import { quickClientSchema } from '@/lib/validation';
import { FormField } from './FormField';
import { Modal } from './Modal';
import { useToast } from './Toast';

export function ClientPicker({ value, onChange }: { value: User | null; onChange: (u: User | null) => void }) {
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const q = useDebounce(search);
  const results = useApi(
    () => (value ? Promise.resolve([] as User[]) : api.page<User>('/users', { role: 'client', isActive: true, search: q, limit: 6, sortBy: 'fullName', sortOrder: 'ASC' }).then((r) => r.data)),
    [q, value],
  );

  return (
    <div className="card stack">
      <div className="card-title" style={{ marginBottom: 0 }}>
        <h2>{t('client')}</h2>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setDialogOpen(true)}>{t('newClient')}</button>
      </div>

      {value ? (
        <div className="choice selected" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <strong>{value.fullName}</strong>
            <div className="muted" dir="ltr" style={{ textAlign: 'start' }}>{value.phone ?? ''} {value.phone ? '·' : ''} {value.email}</div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { onChange(null); setSearch(''); }}>{t('change')}</button>
        </div>
      ) : (
        <>
          <input type="search" placeholder={t('searchClient')} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('searchClient')} />
          <div className="choice-grid">
            {results.data?.map((c) => (
              <button key={c.id} type="button" className="choice" onClick={() => onChange(c)}>
                <strong>{c.fullName}</strong>
                <span className="muted" dir="ltr" style={{ textAlign: 'start' }}>{c.phone ?? c.email}</span>
              </button>
            ))}
          </div>
          {!results.loading && results.data?.length === 0 && <div className="muted">{t('noClientsFound')}</div>}
        </>
      )}

      {dialogOpen && (
        <NewClientDialog
          initialName={search}
          onClose={() => setDialogOpen(false)}
          onCreated={(u) => { onChange(u); setDialogOpen(false); }}
        />
      )}
    </div>
  );
}

interface CreatedClient { user: User; tempPassword: string; emailStatus: string }

function NewClientDialog({ initialName, onClose, onCreated }: { initialName: string; onClose: () => void; onCreated: (u: User) => void }) {
  const { t, dict } = usePreferences();
  const toast = useToast();
  const [created, setCreated] = useState<CreatedClient | null>(null);
  const [copied, setCopied] = useState(false);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(quickClientSchema(dict)),
    defaultValues: { fullName: /\d|@/.test(initialName) ? '' : initialName, email: '', phone: '' },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      setCreated(await api.post<CreatedClient>('/users/clients', { ...v, phone: v.phone || undefined }));
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setError('email', { message: e.message });
      toast.error(e instanceof ApiError ? e.message : 'Error', e instanceof ApiError ? e.errors : undefined);
    }
  });

  const copy = async () => {
    if (!created) return;
    try { await navigator.clipboard.writeText(created.tempPassword); setCopied(true); } catch { /* clipboard blocked */ }
  };

  if (created) {
    return (
      <Modal open title={`${t('accountCreated')}`} onClose={() => onCreated(created.user)}
        footer={<button className="btn btn-primary" onClick={() => onCreated(created.user)}>{t('continueBooking')}</button>}>
        <div className="stack">
          <dl className="kv">
            <dt>{t('fullName')}</dt><dd>{created.user.fullName}</dd>
            <dt>{t('email')}</dt><dd dir="ltr" style={{ textAlign: 'start' }}>{created.user.email}</dd>
            <dt>{t('tempPassword')}</dt>
            <dd className="row">
              <code dir="ltr" style={{ fontSize: '1.15rem', background: 'var(--surface-2)', padding: '4px 10px', borderRadius: 8 }}>{created.tempPassword}</code>
              <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>{copied ? `${t('copied')}` : t('copy')}</button>
            </dd>
          </dl>
          <p className="muted">{t(`email_${created.emailStatus}` as TKey) ?? created.emailStatus}</p>
          <div className="error-list" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>{t('tempPasswordHint')}</div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open title={t('newClient')} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
      <button className="btn btn-primary" onClick={onSubmit} disabled={isSubmitting}>{isSubmitting ? '…' : t('save')}</button>
    </>}>
      <form className="stack" onSubmit={onSubmit} noValidate>
        <FormField label={t('fullName')} error={errors.fullName?.message} htmlFor="nc-name"><input id="nc-name" autoFocus {...register('fullName')} /></FormField>
        <FormField label={t('phone')} error={errors.phone?.message} hint={t('phoneRule')} htmlFor="nc-phone"><input id="nc-phone" dir="ltr" inputMode="tel" {...register('phone')} /></FormField>
        <FormField label={t('email')} error={errors.email?.message} htmlFor="nc-email"><input id="nc-email" type="email" dir="ltr" {...register('email')} /></FormField>
      </form>
    </Modal>
  );
}
