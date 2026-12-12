'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormField } from '@/components/FormField';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api, ApiError } from '@/lib/api';
import { PASSWORD_RE } from '@/lib/validation';
import { AuthLayout } from '../login/AuthLayout';

export default function ChangePasswordPage() {
  const { t, dict } = usePreferences();
  const { user, loading, refresh, logout } = useAuth();
  const toast = useToast();
  const router = useRouter();

  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [loading, user, router]);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(z.object({
      currentPassword: z.string().min(1, dict.required),
      newPassword: z.string().min(8, dict.passwordRule).regex(PASSWORD_RE, dict.passwordRule),
      confirm: z.string().min(1, dict.required),
    }).refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: dict.passwordsDontMatch })),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await api.patch('/users/me/password', { currentPassword, newPassword });
      await refresh();
      toast.success(t('saved'));
      router.replace('/dashboard');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Error', e instanceof ApiError ? e.errors : undefined);
    }
  });

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} className="stack" noValidate>
        <h2>{user?.mustChangePassword ? t('mustChangeTitle') : t('changePassword')}</h2>
        {user?.mustChangePassword && <p className="muted">{t('mustChangeHint')}</p>}
        <FormField label={t('currentPassword')} error={errors.currentPassword?.message} htmlFor="cur">
          <input id="cur" type="password" autoComplete="current-password" {...register('currentPassword')} />
        </FormField>
        <FormField label={t('newPassword')} error={errors.newPassword?.message} hint={t('passwordRule')} htmlFor="np">
          <input id="np" type="password" autoComplete="new-password" {...register('newPassword')} />
        </FormField>
        <FormField label={t('confirmPassword')} error={errors.confirm?.message} htmlFor="cp">
          <input id="cp" type="password" autoComplete="new-password" {...register('confirm')} />
        </FormField>
        <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? t('loading') : t('save')}</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={logout}>{t('logout')}</button>
      </form>
    </AuthLayout>
  );
}
