'use client';
import { useState } from 'react';
import { Pagination } from '@/components/DataTable';
import { ErrorState, Loading, PageHeader } from '@/components/PageHeader';
import { useToast } from '@/components/Toast';
import { usePreferences } from '@/context/PreferencesContext';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { fmtDateTime } from '@/lib/format';
import type { TKey } from '@/lib/i18n';
import type { AppNotification } from '@/lib/types';

export default function NotificationsPage() {
  const { t, prefs } = usePreferences();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { data, loading, error, reload } = useApi(() => api.page<AppNotification>('/notifications', { page, limit: prefs.itemsPerPage, unread: unreadOnly || undefined }), [page, unreadOnly, prefs.itemsPerPage]);

  const readAll = async () => { await api.patch('/notifications/read-all'); toast.success(t('saved')); void reload(); };
  const readOne = async (n: AppNotification) => { if (!n.read) { await api.patch(`/notifications/${n._id}/read`); void reload(); } };

  return (
    <>
      <PageHeader title={t('notifications')} actions={<>
        <label className="check btn btn-ghost"><input type="checkbox" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} /> {t('unreadOnly')}</label>
        <button className="btn btn-primary" onClick={readAll}>{t('markAllRead')}</button>
      </>} />
      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <div className="stack">
          {data?.data.length === 0 && <div className="card state">{t('noData')}</div>}
          {data?.data.map((n) => {
            // show the notification in the language the user selected now
            const text = n.translations?.[prefs.language] ?? { title: n.title, message: n.message };
            return (
              <div key={n._id} className={`notif ${n.read ? '' : 'unread'}`} onClick={() => readOne(n)} role="button" tabIndex={0}>
                <div style={{ flex: 1 }}>
                  <strong>{text.title}</strong>
                  <div>{text.message}</div>
                  <div className="muted" style={{ fontSize: '.8rem' }}>
                    {fmtDateTime(n.createdAt, prefs.language)} · {t(`email_${n.emailStatus}` as TKey) ?? n.emailStatus}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Pagination meta={data?.meta} onPage={setPage} />
    </>
  );
}
