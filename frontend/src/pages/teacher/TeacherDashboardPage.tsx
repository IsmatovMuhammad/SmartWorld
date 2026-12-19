import React from 'react';
import { BookOpen, CheckCircle2, FolderKanban, TrendingUp, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { RecentAttempt } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const TeacherDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t, fmt } = useLanguage();
  const state = useApi(() => teacherApi.dashboard());
  const columns: Column<RecentAttempt>[] = [
    { key: 'student', header: t('col.student'), render: (a) => a.studentName },
    { key: 'exercise', header: t('col.exercise'), render: (a) => a.exerciseTitle },
    { key: 'score', header: t('col.score'), render: (a) => <Badge variant={a.isPassed ? 'emerald' : 'rose'}>{Math.round(a.scorePercent)}%</Badge> },
    { key: 'date', header: t('col.date'), render: (a) => fmt.dateTime(a.completedAt) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('teacher.dashboard.welcome', { name: user?.firstName ?? '' })} description={t('teacher.dashboard.subtitle')} />
      <AsyncView state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title={t('teacher.dashboard.groups')} value={fmt.number(d.groupsCount)} icon={<FolderKanban className="h-5 w-5" />} />
              <StatCard title={t('teacher.dashboard.students')} value={fmt.number(d.studentsCount)} icon={<Users className="h-5 w-5" />} accent="sky" />
              <StatCard title={t('teacher.dashboard.exercises')} value={fmt.number(d.exercisesCount)} subtitle={t('teacher.dashboard.questions', { n: d.questionsCount })} icon={<BookOpen className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('teacher.dashboard.attempts')} value={fmt.number(d.attemptsCount)} subtitle={t('teacher.dashboard.averageScore', { pct: d.averageScorePercent })} icon={<CheckCircle2 className="h-5 w-5" />} accent="amber" />
            </div>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('teacher.dashboard.recent')}</h2>
              <DataTable
                data={d.recentAttempts}
                columns={columns}
                keyExtractor={(a) => `${a.studentName}-${a.completedAt}`}
                empty={{ icon: <TrendingUp className="h-6 w-6" />, title: t('empty.teacherAttempts.title'), description: t('empty.teacherAttempts.desc') }}
              />
            </div>
          </>
        )}
      </AsyncView>
    </div>
  );
};
