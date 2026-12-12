'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import type { TKey } from '@/lib/i18n';
import type { Role } from '@/lib/types';
import { RoleBadge } from './Badges';
import styles from './AppShell.module.css';

const NAV: { href: string; label: TKey; roles: Role[] }[] = [
  { href: '/dashboard', label: 'dashboard', roles: ['admin', 'provider', 'client'] },
  { href: '/appointments', label: 'appointments', roles: ['admin', 'provider', 'client'] },
  { href: '/appointments/new', label: 'book', roles: ['admin', 'client'] },
  { href: '/services', label: 'services', roles: ['admin', 'provider', 'client'] },
  { href: '/schedule', label: 'schedule', roles: ['admin', 'provider'] },
  { href: '/invoices', label: 'invoices', roles: ['admin', 'provider', 'client'] },
  { href: '/users', label: 'users', roles: ['admin'] },
  { href: '/notifications', label: 'notifications', roles: ['admin', 'provider', 'client'] },
  { href: '/audit', label: 'audit', roles: ['admin'] },
  { href: '/profile', label: 'profile', roles: ['admin', 'provider', 'client'] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { t, prefs, update } = usePreferences();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => { if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`); }, [loading, user, router, pathname]);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { if (user?.mustChangePassword) router.replace('/change-password'); }, [user, router]);
  useEffect(() => {
    if (!user) return;
    const load = () => api.page('/notifications', { limit: 1, unread: true }).then((r) => setUnread(r.meta.unread ?? 0)).catch(() => undefined);
    void load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, [user, pathname]);

  if (loading || !user || user.mustChangePassword) return <div className="state full"><span className="spinner" /> {t('loading')}</div>;

  const items = NAV.filter((n) => n.roles.includes(user.role));
  const isActive = (href: string) => pathname === href || (href !== '/appointments' && pathname.startsWith(href + '/')) ||
    (href === '/appointments' && /^\/appointments\/\d+/.test(pathname));

  return (
    <div className={styles.shell}>
      <aside className={`${styles.sidebar} ${open ? styles.open : ''}`}>
        <div className={styles.brand}>
<img src="/icon.svg" alt="" className={styles.logo} />          <div><strong>{t('appName')}</strong><small>{t('tagline')}</small></div>
        </div>
        <nav className={styles.nav}>
          {items.map((n) => (
            <Link key={n.href} href={n.href} className={`${styles.link} ${isActive(n.href) ? styles.active : ''}`}>
              <span>{t(n.label)}</span>
              {n.href === '/notifications' && unread > 0 && <span className={styles.count}>{unread}</span>}
            </Link>
          ))}
        </nav>
        <button className={`${styles.link} ${styles.logout}`} onClick={logout}>{t('logout')}</button>
      </aside>
      {open && <div className={styles.scrim} onClick={() => setOpen(false)} />}

      <div className={styles.main}>
        <header className={styles.topbar}>
          <button className={`icon-btn ${styles.burger}`} onClick={() => setOpen(true)} aria-label={t('menu')}>☰</button>
          <div className={styles.spacer} />
          <button className="icon-btn" title={t('theme')} onClick={() => update({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}>
            {prefs.theme === 'dark' ? '☀' : '☾'}
          </button>
          <button className="icon-btn" title={t('language')} onClick={() => update({ language: prefs.language === 'ar' ? 'en' : 'ar' })}>
            {prefs.language === 'ar' ? 'EN' : 'ع'}
          </button>
          <Link href="/notifications" className={`icon-btn ${styles.bell}`} aria-label={t('notifications')}>
            🔔{unread > 0 && <span className={styles.dot}>{unread}</span>}
          </Link>
          <Link href="/profile" className={styles.user}>
            <span className={styles.avatar}>{user.fullName.charAt(0)}</span>
            <span className={styles.userText}><strong>{user.fullName}</strong><RoleBadge role={user.role} /></span>
          </Link>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
