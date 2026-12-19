import React from 'react';
import { BookOpen, DollarSign, FolderKanban, GraduationCap, Users } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';

export const AdminDashboardPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => adminApi.dashboard());
  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.dashboard.title')} description={t('admin.dashboard.subtitle')} />
      <AsyncView state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title={t('stat.students')} value={fmt.number(d.studentsCount)} icon={<GraduationCap className="h-5 w-5" />} />
              <StatCard title={t('stat.teachers')} value={fmt.number(d.teachersCount)} icon={<Users className="h-5 w-5" />} accent="sky" />
              <StatCard title={t('stat.groups')} value={fmt.number(d.groupsCount)} icon={<FolderKanban className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('stat.courses')} value={fmt.number(d.coursesCount)} subtitle={t('admin.dashboard.lessons', { n: d.lessonsCount })} icon={<BookOpen className="h-5 w-5" />} accent="amber" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard title={t('finance.revenue')} value={fmt.currency(d.finance.totalRevenue)} icon={<DollarSign className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('finance.expenses')} value={fmt.currency(d.finance.totalExpenses)} icon={<DollarSign className="h-5 w-5" />} accent="rose" />
              <StatCard title={t('finance.debt')} value={fmt.currency(d.finance.outstandingDebt)} icon={<DollarSign className="h-5 w-5" />} accent="amber" />
            </div>
            <FinanceChart data={d.finance.monthly} />
          </>
        )}
      </AsyncView>
    </div>
  );
};
