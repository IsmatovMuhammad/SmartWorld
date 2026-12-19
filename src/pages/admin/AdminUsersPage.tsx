import React, { useState } from 'react';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useToast } from '../../context/ToastContext';
import type { StudentProfile } from '../../types';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageParts';
import { ManagedUsersPanel } from '../../components/records/ManagedUsersPanel';
import { StudentProfileView } from '../../components/records/StudentProfileView';

export const AdminUsersPage: React.FC = () => {
  const { toast } = useToast();
  const [tab, setTab] = useState<'students' | 'teachers'>('students');
  const [profile, setProfile] = useState<StudentProfile | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader title="Students & Teachers" description="Create, edit, deactivate and delete student and teacher accounts." />
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
        {(['students', 'teachers'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
          >
            {t}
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
          extraColumns={[{ key: 'groups', header: 'Groups', render: (u) => u.groupsCount }]}
          onView={(u) => adminApi.student(u.id).then(setProfile).catch((err) => toast(extractApiError(err), 'error'))}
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
          extraColumns={[{ key: 'groups', header: 'Groups / Students', render: (u) => `${u.groupsCount} / ${u.studentsCount}` }]}
        />
      )}
      <Modal open={Boolean(profile)} onClose={() => setProfile(null)} title={profile?.fullName ?? ''} maxWidth="lg">
        {profile && <StudentProfileView profile={profile} />}
      </Modal>
    </div>
  );
};
