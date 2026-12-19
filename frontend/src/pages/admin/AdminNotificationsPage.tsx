import React from 'react';
import { PageHeader } from '../../components/ui/PageParts';
import { NotificationsList } from '../../components/records/MessagesAndNotifications';

export const AdminNotificationsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader title="Notifications" description="Your notifications." />
    <NotificationsList />
  </div>
);
