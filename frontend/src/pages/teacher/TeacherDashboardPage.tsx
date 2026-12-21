import React from 'react';
import { CheckCircle2, ClipboardList, FolderKanban, Inbox, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { RecentSubmission } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

const statusVariant = (s: string) => (s === 'Graded' ? 'emerald' : s === 'Late' ? 'rose' : s === 'Assigned' ? 'neutral' : 'amber');

export const TeacherDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t, tx, fmt } = useLanguage();
  const state = useApi(() => teacherApi.dashboard());
  const columns: Column<RecentSubmission>[] = [
    { key: 'student', header: t('col.student'), render: (s) => s.studentName },
    { key: 'homework', header: t('col.homework'), render: (s) => s.homeworkTitle },
    { key: 'status', header: t('col.status'), render: (s) => <Badge variant={statusVariant(s.status)}>{tx(`enum.homework.${s.status}`)}</Badge> },
    { key: 'score', header: t('col.score'), render: (s) => (s.score != null ? `${s.score} / ${s.maxScore}` : '—') },
    { key: 'date', header: t('col.date'), render: (s) => fmt.dateTime(s.submittedAt) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('teacher.dashboard.welcome', { name: user?.firstName ?? '' })} description={t('teacher.dashboard.homeworkSubtitle')} />
      <AsyncView state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title={t('teacher.dashboard.groups')} value={fmt.number(d.groupsCount)} icon={<FolderKanban className="h-5 w-5" />} />
              <StatCard title={t('teacher.dashboard.students')} value={fmt.number(d.studentsCount)} icon={<Users className="h-5 w-5" />} accent="sky" />
              <StatCard title={t('teacher.dashboard.homework')} value={fmt.number(d.homeworkCount)} icon={<ClipboardList className="h-5 w-5" />} accent="emerald" />
              <StatCard
                title={t('teacher.dashboard.toReview')}
                value={fmt.number(d.toReviewCount)}
                subtitle={t('teacher.dashboard.graded', { n: d.gradedCount })}
                icon={<CheckCircle2 className="h-5 w-5" />}
                accent="amber"
              />
            </div>
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('teacher.dashboard.recentSubmissions')}</h2>
              <DataTable
                data={d.recentSubmissions ?? []}
                columns={columns}
                keyExtractor={(s) => `${s.studentName}-${s.homeworkTitle}-${s.submittedAt}`}
                empty={{ icon: <Inbox className="h-6 w-6" />, title: t('empty.teacherSubmissions.title'), description: t('empty.teacherSubmissions.desc') }}
              />
            </div>
          </>
        )}
      </AsyncView>
    </div>
  );
};
