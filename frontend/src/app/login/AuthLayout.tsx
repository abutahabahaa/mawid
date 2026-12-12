'use client';
import { usePreferences } from '@/context/PreferencesContext';

export function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t, prefs, update } = usePreferences();
  const features = prefs.language === 'ar'
    ? ['حجز مواعيد أونلاين بالأوقات المتاحة فقط، وإغلاق تلقائي في أيام العيد', 'تأكيد وتذكير عبر البريد الإلكتروني', 'فواتير تلقائية بصيغة PDF', 'لوحة تحكم وتقارير لحظية']
    : ['Online booking with real free time slots', 'E-mail confirmations and reminders', 'Automatic PDF invoices', 'Live dashboard and reports'];
  return (
    <div className="auth-page">
      <section className="auth-hero">
        <h1>{t('appName')}</h1>
        <p>{t('tagline')}</p>
        <ul>{features.map((f) => <li key={f}>{f}</li>)}</ul>
      </section>
      <section className="auth-panel">
        <div className="auth-card card">
          <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 8 }}>
            <button className="icon-btn" type="button" onClick={() => update({ language: prefs.language === 'ar' ? 'en' : 'ar' }, false)}>{prefs.language === 'ar' ? 'EN' : 'ع'}</button>
            <button className="icon-btn" type="button" onClick={() => update({ theme: prefs.theme === 'dark' ? 'light' : 'dark' }, false)}>{prefs.theme === 'dark' ? '☀' : '☾'}</button>
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}
