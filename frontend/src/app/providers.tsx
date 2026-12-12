'use client';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastProvider } from '@/components/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { PreferencesProvider } from '@/context/PreferencesContext';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PreferencesProvider>
      <AuthProvider>
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorkerRegister />
      </AuthProvider>
    </PreferencesProvider>
  );
}
