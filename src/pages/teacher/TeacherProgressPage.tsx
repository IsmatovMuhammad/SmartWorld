import React from 'react';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { StudentProfile } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader, ProgressBar } from '../../components/ui/PageParts';

const columns: Column<StudentProfile>[] = [
  { key: 'name', header: 'Student', render: (s) => <span className="font-medium">{s.fullName}</span> },
  { key: 'bar', header: 'Progress', render: (s) => <div className="w-40 space-y-1"><ProgressBar percent={s.progress.progressPercent} /><p className="text-xs text-slate-500">{s.progress.progressPercent}%</p></div> },
  { key: 'lessons', header: 'Lessons', render: (s) => `${s.progress.completedLessons}/${s.progress.totalLessons}` },
  { key: 'ex', header: 'Exercises', render: (s) => `${s.progress.completedExercises}/${s.progress.totalExercises}` },
  { key: 'acc', header: 'Accuracy', render: (s) => `${s.progress.accuracyPercent}%` },
  { key: 'streak', header: 'Streak', render: (s) => `${s.progress.currentStreak} d` },
];

export const TeacherProgressPage: React.FC = () => {
  const state = useApi(() => teacherApi.students());
  return (
    <div className="space-y-6">
      <PageHeader title="Student Progress" description="Real progress of the students in your groups." />
      <AsyncView state={state}>
        {(list) => <DataTable data={list} columns={columns} keyExtractor={(s) => s.id} emptyTitle="No data yet" emptyDescription="There are no students in your groups." />}
      </AsyncView>
    </div>
  );
};
