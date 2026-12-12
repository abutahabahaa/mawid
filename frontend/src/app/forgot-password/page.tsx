'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormField } from '@/components/FormField';
import { useToast } from '@/components/Toast';
import { usePreferences } from '@/context/PreferencesContext';
import { api, ApiError } from '@/lib/api';
import { AuthLayout } from '../login/AuthLayout';

export default function ForgotPasswordPage() {
  const { t, dict } = usePreferences();
  const toast = useToast();
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(z.object({ email: z.string().min(1, dict.required).email(dict.invalidEmail) })),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Error');
    }
  });

  return (
    <AuthLayout>
      {sent ? (
        <div className="stack">
          <h2>{t('forgotPassword')}</h2>
          <p>{t('resetLinkSent')}</p>
          <Link className="btn btn-ghost btn-block" href="/login">{t('backToLogin')}</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="stack" noValidate>
          <h2>{t('forgotPassword')}</h2>
          <p className="muted">{t('forgotHint')}</p>
          <FormField label={t('email')} error={errors.email?.message} htmlFor="email">
            <input id="email" type="email" dir="ltr" autoComplete="email" {...register('email')} />
          </FormField>
          <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? t('loading') : t('sendResetLink')}</button>
          <Link href="/login" style={{ textAlign: 'center' }}>{t('backToLogin')}</Link>
        </form>
      )}
    </AuthLayout>
  );
}
