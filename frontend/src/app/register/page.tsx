'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { FormField } from '@/components/FormField';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { ApiError } from '@/lib/api';
import { registerSchema } from '@/lib/validation';
import { AuthLayout } from '../login/AuthLayout';

export default function RegisterPage() {
  const { dict, t } = usePreferences();
  const { register: signUp } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema(dict)),
    defaultValues: { fullName: '', email: '', phone: '', password: '' },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      await signUp({ ...v, phone: v.phone || undefined });
      toast.success(t('saved'));
      router.replace('/dashboard');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setError('email', { message: e.message });
      toast.error(e instanceof ApiError ? e.message : 'Registration failed', e instanceof ApiError ? e.errors : undefined);
    }
  });

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} className="stack" noValidate>
        <h2>{t('register')}</h2>
        <FormField label={t('fullName')} error={errors.fullName?.message} htmlFor="fullName"><input id="fullName" {...register('fullName')} /></FormField>
        <FormField label={t('email')} error={errors.email?.message} htmlFor="email"><input id="email" type="email" {...register('email')} /></FormField>
        <FormField label={t('phone')} error={errors.phone?.message} hint={t('phoneRule')} htmlFor="phone"><input id="phone" inputMode="tel" dir="ltr" {...register('phone')} /></FormField>
        <FormField label={t('password')} error={errors.password?.message} hint={t('passwordRule')} htmlFor="password"><input id="password" type="password" {...register('password')} /></FormField>
        <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? t('loading') : t('register')}</button>
        <p className="muted">{t('haveAccount')} <Link href="/login">{t('login')}</Link></p>
      </form>
    </AuthLayout>
  );
}
