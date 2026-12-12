'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { FormField } from '@/components/FormField';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { ApiError } from '@/lib/api';
import { loginSchema } from '@/lib/validation';
import { AuthLayout } from './AuthLayout';

const DEMO = [['admin@mawid.ps', 'admin'], ['sara@mawid.ps', 'providerRole'], ['ahmad@example.com', 'clientRole']] as const;

function LoginForm() {
  const { dict, t } = usePreferences();
  const { login } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema(dict)), defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await login(values.email, values.password);
      toast.success(t('login'));
      router.replace(params.get('next') || '/dashboard');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Login failed');
    }
  });

  return (
    <form onSubmit={onSubmit} className="stack" noValidate>
      <h2>{t('login')}</h2>
      {params.get('expired') && <div className="error-list">Session expired, please log in again.</div>}
      <FormField label={t('email')} error={errors.email?.message} htmlFor="email">
        <input id="email" type="email" autoComplete="email" {...register('email')} />
      </FormField>
      <FormField label={t('password')} error={errors.password?.message} htmlFor="password">
        <input id="password" type="password" autoComplete="current-password" {...register('password')} />
      </FormField>
      <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? t('loading') : t('login')}</button>
      <Link href="/forgot-password" style={{ textAlign: 'center' }}>{t('forgotPassword')}</Link>
      <div className="demo">
        <strong>{t('demoAccounts')}</strong>
        {DEMO.map(([email, role]) => (
          <button type="button" key={email} onClick={() => { setValue('email', email); setValue('password', 'Password123'); }}>
            {t(role)}: {email}
          </button>
        ))}
      </div>
      <p className="muted">{t('noAccount')} <Link href="/register">{t('register')}</Link></p>
    </form>
  );
}

export default function LoginPage() {
  return <AuthLayout><Suspense><LoginForm /></Suspense></AuthLayout>;
}
