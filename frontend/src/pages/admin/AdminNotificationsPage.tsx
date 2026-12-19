import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { PageHeader } from '../../components/ui/PageParts';
import { NotificationsList } from '../../components/records/MessagesAndNotifications';

export const AdminNotificationsPage: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.notifications.title')} description={t('admin.notifications.subtitle')} />
      <NotificationsList />
    </div>
  );
};
