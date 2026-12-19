import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { StudentProfile } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader, ProgressBar } from '../../components/ui/PageParts';
import { StudentProfilePanel } from '../../components/records/StudentProfilePanel';

export const TeacherProgressPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => teacherApi.students());
  const [profileId, setProfileId] = useState<string | null>(null);
  const columns: Column<StudentProfile>[] = [
    { key: 'name', header: t('col.student'), render: (s) => <span className="font-medium">{s.fullName}</span> },
    { key: 'bar', header: t('col.progress'), render: (s) => <div className="w-40 space-y-1"><ProgressBar percent={s.progress.progressPercent} color={s.groups[0]?.courseColor} /><p className="text-xs text-slate-500">{s.progress.progressPercent}%</p></div> },
    { key: 'lessons', header: t('col.lessons'), render: (s) => `${s.progress.completedLessons}/${s.progress.totalLessons}` },
    { key: 'ex', header: t('col.exercises'), render: (s) => `${s.progress.completedExercises}/${s.progress.totalExercises}` },
    { key: 'acc', header: t('col.accuracy'), render: (s) => `${s.progress.accuracyPercent}%` },
    { key: 'streak', header: t('col.streak'), render: (s) => t('common.days', { n: s.progress.currentStreak }) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('teacher.progress.title')} description={t('teacher.progress.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(s) => s.id}
            onRowClick={(s) => setProfileId(s.id)}
            empty={{ icon: <TrendingUp className="h-6 w-6" />, title: t('empty.teacherStudents.title'), description: t('empty.teacherStudents.desc') }}
          />
        )}
      </AsyncView>
      <StudentProfilePanel studentId={profileId} viewer="Teacher" onClose={() => setProfileId(null)} />
    </div>
  );
};
