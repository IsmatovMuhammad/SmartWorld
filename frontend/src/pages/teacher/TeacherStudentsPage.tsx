import React, { useState } from 'react';
import { Eye, GraduationCap } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { StudentProfile } from '../../types';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { StudentProfilePanel } from '../../components/records/StudentProfilePanel';

export const TeacherStudentsPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => teacherApi.students());
  const [profileId, setProfileId] = useState<string | null>(null);

  const columns: Column<StudentProfile>[] = [
    { key: 'name', header: t('col.student'), render: (s) => <div><p className="font-semibold">{s.fullName}</p><p className="text-xs text-slate-500">{s.email}</p></div> },
    { key: 'groups', header: t('col.groups'), render: (s) => <span className="text-xs">{s.groups.map((g) => `${g.groupName} (${g.level})`).join(', ')}</span> },
    { key: 'progress', header: t('col.progress'), render: (s) => `${s.progress.progressPercent}%` },
    { key: 'accuracy', header: t('col.accuracy'), render: (s) => `${s.progress.accuracyPercent}%` },
    { key: 'coins', header: t('col.coins'), render: (s) => s.progress.totalCoins },
    {
      key: 'view',
      header: t('col.profile'),
      render: (s) => (
        <Button size="sm" variant="outline" leftIcon={<Eye className="h-3.5 w-3.5" />} onClick={(e) => { e.stopPropagation(); setProfileId(s.id); }}>
          {t('common.view')}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('teacher.students.title')} description={t('teacher.students.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(s) => s.id}
            searchPlaceholder={t('teacher.students.search')}
            searchFilter={(s, q) => s.fullName.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)}
            onRowClick={(s) => setProfileId(s.id)}
            empty={{ icon: <GraduationCap className="h-6 w-6" />, title: t('empty.teacherStudents.title'), description: t('empty.teacherStudents.desc') }}
          />
        )}
      </AsyncView>
      <StudentProfilePanel studentId={profileId} viewer="Teacher" onClose={() => setProfileId(null)} />
    </div>
  );
};
