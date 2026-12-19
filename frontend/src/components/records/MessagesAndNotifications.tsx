import React from 'react';
import { Bell, MessageSquare } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { meApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { MessageRecord, NotificationRecord } from '../../types';
import { Badge } from '../ui/Badge';
import { DataTable, type Column } from '../ui/DataTable';
import { AsyncView, PageHeader } from '../ui/PageParts';

export const NotificationsList: React.FC = () => {
  const { t, tx, fmt } = useLanguage();
  const state = useApi(() => meApi.notifications());
  const columns: Column<NotificationRecord>[] = [
    { key: 'title', header: t('col.notification'), render: (n) => <div><p className="font-medium">{n.title}</p><p className="text-xs text-slate-500">{n.body}</p></div> },
    { key: 'type', header: t('col.type'), render: (n) => tx(`enum.notification.${n.type}`) },
    { key: 'read', header: t('col.status'), render: (n) => <Badge variant={n.isRead ? 'neutral' : 'indigo'}>{n.isRead ? t('notifications.read') : t('notifications.unread')}</Badge> },
    { key: 'date', header: t('col.date'), render: (n) => fmt.dateTime(n.createdAt) },
  ];
  return (
    <AsyncView state={state}>
      {(list) => (
        <DataTable
          data={list}
          columns={columns}
          keyExtractor={(n) => n.id}
          empty={{ icon: <Bell className="h-6 w-6" />, title: t('empty.notifications.title'), description: t('empty.notifications.desc') }}
        />
      )}
    </AsyncView>
  );
};

export const MessagesAndNotifications: React.FC = () => {
  const { t, fmt } = useLanguage();
  const messages = useApi(() => meApi.messages());
  const columns: Column<MessageRecord>[] = [
    { key: 'from', header: t('col.from'), render: (m) => m.senderName },
    { key: 'to', header: t('col.to'), render: (m) => m.receiverName },
    { key: 'content', header: t('col.message'), render: (m) => m.content },
    { key: 'date', header: t('col.date'), render: (m) => fmt.dateTime(m.createdAt) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('messages.title')} description={t('messages.subtitle')} />
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('messages.messages')}</h2>
        <AsyncView state={messages}>
          {(list) => (
            <DataTable
              data={list}
              columns={columns}
              keyExtractor={(m) => m.id}
              empty={{ icon: <MessageSquare className="h-6 w-6" />, title: t('empty.messages.title'), description: t('empty.messages.desc') }}
            />
          )}
        </AsyncView>
      </div>
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('messages.notifications')}</h2>
        <NotificationsList />
      </div>
    </div>
  );
};
