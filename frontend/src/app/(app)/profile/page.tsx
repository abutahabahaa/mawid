'use client';
import { useState } from 'react';
import { RoleBadge } from '@/components/Badges';
import { FormField } from '@/components/FormField';
import { PageHeader } from '@/components/PageHeader';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { usePreferences } from '@/context/PreferencesContext';
import { api, ApiError } from '@/lib/api';
import type { Preferences } from '@/lib/types';
import { PASSWORD_RE, PHONE_RE } from '@/lib/validation';

export default function ProfilePage() {
  const { t, prefs, update } = usePreferences();
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pwa = useInstallPrompt();

  const savePref = async (patch: Partial<Preferences>) => {
    try { await update(patch); toast.success(t('saved')); } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Error'); }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (fullName.trim().length < 3) errs.fullName = t('required');
    if (phone && !PHONE_RE.test(phone)) errs.phone = t('phoneRule');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try { await api.patch('/users/me/profile', { fullName, phone: phone || undefined }); await refresh(); toast.success(t('saved')); }
    catch (err) { toast.error(err instanceof ApiError ? err.message : 'Error', err instanceof ApiError ? err.errors : undefined); }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.newPassword.length < 8 || !PASSWORD_RE.test(pw.newPassword)) { setErrors({ newPassword: t('passwordRule') }); return; }
    setErrors({});
    try { await api.patch('/users/me/password', pw); setPw({ currentPassword: '', newPassword: '' }); toast.success(t('saved')); }
    catch (err) { toast.error(err instanceof ApiError ? err.message : 'Error'); }
  };

  return (
    <>
      <PageHeader title={t('profile')} />
      <div className="grid-2">
        <section className="card stack">
          <div className="card-title"><h2>{t('preferences')}</h2><span className="muted" style={{ fontSize: '.8rem' }}>MongoDB</span></div>
          <FormField label={t('theme')}>
            <select value={prefs.theme} onChange={(e) => savePref({ theme: e.target.value as Preferences['theme'] })}>
              <option value="light">{t('light')}</option><option value="dark">{t('dark')}</option>
            </select>
          </FormField>
          <FormField label={t('language')}>
            <select value={prefs.language} onChange={(e) => savePref({ language: e.target.value as Preferences['language'] })}>
              <option value="ar">العربية</option><option value="en">English</option>
            </select>
          </FormField>
          <FormField label={t('fontSize')}>
            <select value={prefs.fontSize} onChange={(e) => savePref({ fontSize: e.target.value as Preferences['fontSize'] })}>
              <option value="sm">{t('small')}</option><option value="md">{t('medium')}</option><option value="lg">{t('large')}</option>
            </select>
          </FormField>
          <FormField label={t('itemsPerPage')}>
            <select value={prefs.itemsPerPage} onChange={(e) => savePref({ itemsPerPage: Number(e.target.value) })}>
              {[5, 10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </FormField>
          <label className="check"><input type="checkbox" checked={prefs.emailNotifications} onChange={(e) => savePref({ emailNotifications: e.target.checked })} /> {t('emailNotifications')}</label>

          <div className="card stack" style={{ background: 'var(--primary-soft)', borderColor: 'transparent' }}>
            <h3>{t('installApp')}</h3>
            {pwa.installed ? <strong>{t('installed')}</strong> : (
              <>
                <p className="muted" style={{ margin: 0 }}>{t('installHint')}</p>
                {pwa.canInstall
                  ? <button type="button" className="btn btn-primary" onClick={pwa.install}>{t('installNow')}</button>
                  : <p style={{ margin: 0 }}>{pwa.isIos ? t('installIos') : t('installManual')}</p>}
              </>
            )}
          </div>
        </section>

        <div className="stack">
          <form className="card stack" onSubmit={saveProfile} noValidate>
            <div className="card-title"><h2>{t('personalInfo')}</h2>{user && <RoleBadge role={user.role} />}</div>
            <FormField label={t('email')}><input value={user?.email ?? ''} disabled dir="ltr" /></FormField>
            <FormField label={t('fullName')} error={errors.fullName}><input value={fullName} onChange={(e) => setFullName(e.target.value)} /></FormField>
            <FormField label={t('phone')} error={errors.phone} hint={t('phoneRule')}><input value={phone} dir="ltr" onChange={(e) => setPhone(e.target.value)} /></FormField>
            <button className="btn btn-primary">{t('save')}</button>
          </form>
          <form className="card stack" onSubmit={changePassword} noValidate>
            <h2>{t('changePassword')}</h2>
            <FormField label={t('currentPassword')}><input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></FormField>
            <FormField label={t('newPassword')} error={errors.newPassword} hint={t('passwordRule')}><input type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></FormField>
            <button className="btn btn-ghost" disabled={!pw.currentPassword || !pw.newPassword}>{t('save')}</button>
          </form>
        </div>
      </div>
    </>
  );
}
