import React from 'react';
import { superAdminApi } from '../../lib/api';
import { PageHeader } from '../../components/ui/PageParts';
import { ManagedUsersPanel } from '../../components/records/ManagedUsersPanel';

export const SuperAdminAdminsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader title="Admin Management" description="Only the SuperAdmin can create, edit and delete Admin accounts." />
    <ManagedUsersPanel
      entity="Admin"
      load={superAdminApi.admins}
      create={superAdminApi.createAdmin}
      update={superAdminApi.updateAdmin}
      remove={superAdminApi.deleteAdmin}
    />
  </div>
);
