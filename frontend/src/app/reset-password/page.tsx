'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { FormField } from '@/components/FormField';
import { useToast } from '@/components/Toast';
import { usePreferences } from '@/context/PreferencesContext';
import { api, ApiError } from '@/lib/api';
import { newPasswordSchema } from '@/lib/validation';
import { AuthLayout } from '../login/AuthLayout';

function ResetForm() {
  const { t, dict } = usePreferences();
  const toast = useToast();
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(newPasswordSchema(dict)), defaultValues: { newPassword: '', confirm: '' },
  });

  if (!/^[a-f0-9]{64}$/.test(token)) {
    return (
      <div className="stack">
        <div className="error-list">{t('invalidLink')}</div>
        <Link className="btn btn-primary btn-block" href="/forgot-password">{t('forgotPassword')}</Link>
      </div>
    );
  }

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      toast.success(t('passwordResetDone'));
      router.replace('/login');
    } catch (e) {
      toast.error(e instanceof ApiError && e.status === 400 ? t('invalidLink') : 'Error');
    }
  });

  return (
    <form onSubmit={onSubmit} className="stack" noValidate>
      <h2>{t('setNewPassword')}</h2>
      <FormField label={t('newPassword')} error={errors.newPassword?.message} hint={t('passwordRule')} htmlFor="np">
        <input id="np" type="password" autoComplete="new-password" {...register('newPassword')} />
      </FormField>
      <FormField label={t('confirmPassword')} error={errors.confirm?.message} htmlFor="cp">
        <input id="cp" type="password" autoComplete="new-password" {...register('confirm')} />
      </FormField>
      <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? t('loading') : t('save')}</button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return <AuthLayout><Suspense><ResetForm /></Suspense></AuthLayout>;
}
