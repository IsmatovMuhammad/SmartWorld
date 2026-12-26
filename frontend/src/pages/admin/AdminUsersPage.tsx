import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { PageHeader } from '../../components/ui/PageParts';
import { ManagedUsersPanel } from '../../components/records/ManagedUsersPanel';
import { StudentProfilePanel } from '../../components/records/StudentProfilePanel';

export const AdminUsersPage: React.FC = () => {
  const { t } = useLanguage();
  const [profileId, setProfileId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.users.title')} description={t('admin.users.subtitle')} />
      <ManagedUsersPanel
        entity="Student"
        load={adminApi.students}
        create={adminApi.createStudent}
        update={adminApi.updateStudent}
        remove={adminApi.deleteStudent}
        onView={(u) => setProfileId(u.id)}
      />
      <StudentProfilePanel studentId={profileId} onClose={() => setProfileId(null)} />
    </div>
  );
};
