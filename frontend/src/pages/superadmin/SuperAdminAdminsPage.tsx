import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { superAdminApi } from '../../lib/api';
import { PageHeader } from '../../components/ui/PageParts';
import { ManagedUsersPanel } from '../../components/records/ManagedUsersPanel';

export const SuperAdminAdminsPage: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.admins.title')} description={t('superadmin.admins.subtitle')} />
      <ManagedUsersPanel entity="Admin" load={superAdminApi.admins} create={superAdminApi.createAdmin} update={superAdminApi.updateAdmin} remove={superAdminApi.deleteAdmin} />
    </div>
  );
};
