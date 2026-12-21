import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { PageHeader } from '../../components/ui/PageParts';
import { ManagedUsersPanel } from '../../components/records/ManagedUsersPanel';
import { StudentProfilePanel } from '../../components/records/StudentProfilePanel';

export const AdminUsersPage: React.FC = () => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'students' | 'teachers'>('students');
  const [profileId, setProfileId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.users.title')} description={t('admin.users.subtitle')} />
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-[#2C3866] dark:bg-[#141C36]" role="tablist">
        {(['students', 'teachers'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold ${tab === k ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
          >
            {k === 'students' ? t('admin.users.tabStudents') : t('admin.users.tabTeachers')}
          </button>
        ))}
      </div>
      {tab === 'students' ? (
        <ManagedUsersPanel
          key="students"
          entity="Student"
          load={adminApi.students}
          create={adminApi.createStudent}
          update={adminApi.updateStudent}
          remove={adminApi.deleteStudent}
          extraColumns={[{ key: 'groups', header: t('col.groups'), render: (u) => u.groupsCount }]}
          onView={(u) => setProfileId(u.id)}
        />
      ) : (
        <ManagedUsersPanel
          key="teachers"
          entity="Teacher"
          load={adminApi.teachers}
          create={adminApi.createTeacher}
          update={adminApi.updateTeacher}
          remove={adminApi.deleteTeacher}
          withSpecialization
          extraColumns={[{ key: 'groups', header: t('col.groupsStudents'), render: (u) => `${u.groupsCount} / ${u.studentsCount}` }]}
        />
      )}
      <StudentProfilePanel studentId={profileId} viewer="Admin" onClose={() => setProfileId(null)} />
    </div>
  );
};
