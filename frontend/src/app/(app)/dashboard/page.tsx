'use client';
import Link from 'next/link';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { StatusBadge } from '@/components/Badges';
import { ErrorState, Loading, PageHeader, StatCard } from '@/components/PageHeader';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { fmtMoney } from '@/lib/format';
import type { TKey } from '@/lib/i18n';

interface Summary {
  role: string; currency: string;
  statusCounts: Record<string, number>; totalAppointments: number; todayAppointments: number;
  attendanceRate: number | null; cancellationRate: number;
  upcoming: { id: number; date: string; time: string; status: string; service: string; client: string; provider: string }[];
  revenueByMonth: { month: string; paid: number; unpaid: number }[];
  topServices: { name: string; count: number }[];
  totals: { clients?: number; providers?: number; services?: number; unpaidTotal: number };
}

const STATUS_COLORS: Record<string, string> = { pending: '#d97706', confirmed: '#2563eb', completed: '#16a34a', cancelled: '#dc2626', no_show: '#64748b' };

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const { t, prefs } = usePreferences();
  const { data, loading, error, reload } = useApi(() => api.get<Summary>('/dashboard/summary'));
  const lang = prefs.language;

  if (loading) return <Loading text={t('loading')} />;
  if (error || !data) return <ErrorState message={error ?? ''} onRetry={reload} />;

  const pie = Object.entries(data.statusCounts).filter(([, v]) => v > 0).map(([k, v]) => ({ name: t(k as TKey), key: k, value: v }));
  const money = (v: number) => fmtMoney(v, data.currency, lang);

  return (
    <>
      <PageHeader
        title={`${t('dashboard')} — ${user?.fullName}`}
        actions={<>
          {hasRole('admin', 'client') && <Link className="btn btn-primary" href="/appointments/new">{t('book')}</Link>}
          <button className="btn btn-ghost" onClick={() => api.download('/dashboard/export/appointments.csv', 'appointments.csv')}>{t('exportCsv')}</button>
        </>}
      />

      <div className="grid-4">
        <StatCard label={t('todayAppointments')} value={data.todayAppointments} tone="info" />
        <StatCard label={t('totalAppointments')} value={data.totalAppointments} />
        <StatCard label={t('attendanceRate')} value={data.attendanceRate === null ? '—' : `${data.attendanceRate}%`} tone="success" hint={`${t('cancellationRate')}: ${data.cancellationRate}%`} />
        <StatCard label={t('unpaidTotal')} value={money(data.totals.unpaidTotal)} tone="warning" />
      </div>

      {data.totals.clients !== undefined && (
        <div className="grid-3 mt">
          <StatCard label={t('clients')} value={data.totals.clients} tone="success" />
          <StatCard label={t('providers')} value={data.totals.providers} tone="info" />
          <StatCard label={t('services')} value={data.totals.services} />
        </div>
      )}

      <div className="grid-2 mt">
        <div className="card">
          <div className="card-title"><h2>{t('revenue')}</h2></div>
          {data.revenueByMonth.length === 0 ? <div className="state">{t('noData')}</div> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.revenueByMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" stroke="var(--muted)" fontSize={12} reversed={lang === 'ar'} />
                <YAxis stroke="var(--muted)" fontSize={12} orientation={lang === 'ar' ? 'right' : 'left'} />
                <Tooltip formatter={(v) => money(Number(v))} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)' }} />
                <Legend />
                <Bar dataKey="paid" name={t('paid')} stackId="a" fill="#2563eb" radius={[0, 0, 0, 0]} />
                <Bar dataKey="unpaid" name={t('unpaid')} stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="card">
          <div className="card-title"><h2>{t('byStatus')}</h2></div>
          {pie.length === 0 ? <div className="state">{t('noData')}</div> : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
                  {pie.map((p) => <Cell key={p.key} fill={STATUS_COLORS[p.key]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)' }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="grid-2 mt">
        <div className="card">
          <div className="card-title"><h2>{t('upcoming')}</h2><Link href="/appointments">{t('appointments')}</Link></div>
          {data.upcoming.length === 0 ? <div className="state">{t('noData')}</div> : (
            <ul className="list-plain">
              {data.upcoming.map((u) => (
                <li key={u.id}>
                  <Link href={`/appointments/${u.id}`}>
                    <strong>{u.service}</strong>
                    <div className="muted">{data.role === 'client' ? u.provider : u.client} · {u.date} {u.time}</div>
                  </Link>
                  <StatusBadge status={u.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <div className="card-title"><h2>{t('topServices')}</h2></div>
          {data.topServices.length === 0 ? <div className="state">{t('noData')}</div> : (
            <ul className="list-plain">
              {data.topServices.map((s) => <li key={s.name}><span>{s.name}</span><strong>{s.count}</strong></li>)}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
