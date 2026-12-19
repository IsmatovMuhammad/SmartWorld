import React from 'react';
import { meApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatDate } from '../../lib/format';
import type { MessageRecord, NotificationRecord } from '../../types';
import { Badge } from '../ui/Badge';
import { DataTable, type Column } from '../ui/DataTable';
import { AsyncView, PageHeader } from '../ui/PageParts';

const messageColumns: Column<MessageRecord>[] = [
  { key: 'from', header: 'From', render: (m) => m.senderName },
  { key: 'to', header: 'To', render: (m) => m.receiverName },
  { key: 'content', header: 'Message', render: (m) => m.content },
  { key: 'date', header: 'Date', render: (m) => formatDate(m.createdAt) },
];

const notificationColumns: Column<NotificationRecord>[] = [
  { key: 'title', header: 'Notification', render: (n) => <div><p className="font-medium">{n.title}</p><p className="text-xs text-slate-500">{n.body}</p></div> },
  { key: 'type', header: 'Type', render: (n) => n.type },
  { key: 'read', header: 'Status', render: (n) => <Badge variant={n.isRead ? 'neutral' : 'indigo'}>{n.isRead ? 'Read' : 'Unread'}</Badge> },
  { key: 'date', header: 'Date', render: (n) => formatDate(n.createdAt) },
];

export const NotificationsList: React.FC = () => {
  const state = useApi(() => meApi.notifications());
  return (
    <AsyncView state={state}>
      {(list) => <DataTable data={list} columns={notificationColumns} keyExtractor={(n) => n.id} emptyTitle="No data yet" emptyDescription="You have no notifications." />}
    </AsyncView>
  );
};

export const MessagesAndNotifications: React.FC = () => {
  const messages = useApi(() => meApi.messages());
  return (
    <div className="space-y-6">
      <PageHeader title="Messages & Notifications" description="Your messages and notifications." />
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Messages</h2>
        <AsyncView state={messages}>
          {(list) => <DataTable data={list} columns={messageColumns} keyExtractor={(m) => m.id} emptyTitle="No data yet" emptyDescription="You have no messages." />}
        </AsyncView>
      </div>
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Notifications</h2>
        <NotificationsList />
      </div>
    </div>
  );
};
