import React from 'react';
import { BookOpen, CheckCircle2, FolderKanban, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatDate } from '../../lib/format';
import type { RecentAttempt } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

const columns: Column<RecentAttempt>[] = [
  { key: 'student', header: 'Student', render: (a) => a.studentName },
  { key: 'exercise', header: 'Exercise', render: (a) => a.exerciseTitle },
  { key: 'score', header: 'Score', render: (a) => <Badge variant={a.isPassed ? 'emerald' : 'rose'}>{Math.round(a.scorePercent)}%</Badge> },
  { key: 'date', header: 'Date', render: (a) => formatDate(a.completedAt) },
];

export const TeacherDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const state = useApi(() => teacherApi.dashboard());
  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, ${user?.firstName ?? ''}`} description="Your groups, students and exercises." />
      <AsyncView state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title="My Groups" value={d.groupsCount} icon={<FolderKanban className="h-5 w-5" />} />
              <StatCard title="My Students" value={d.studentsCount} icon={<Users className="h-5 w-5" />} accent="sky" />
              <StatCard title="Exercises" value={d.exercisesCount} subtitle={`${d.questionsCount} questions`} icon={<BookOpen className="h-5 w-5" />} accent="emerald" />
              <StatCard title="Attempts" value={d.attemptsCount} subtitle={`Average score ${d.averageScorePercent}%`} icon={<CheckCircle2 className="h-5 w-5" />} accent="amber" />
            </div>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Recent attempts on your exercises</h2>
              <DataTable data={d.recentAttempts} columns={columns} keyExtractor={(a) => `${a.studentName}-${a.completedAt}`} emptyTitle="No data yet" emptyDescription="No student has finished one of your exercises yet." />
            </div>
          </>
        )}
      </AsyncView>
    </div>
  );
};
