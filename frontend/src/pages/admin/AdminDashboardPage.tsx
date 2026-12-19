import React from 'react';
import { BookOpen, DollarSign, FolderKanban, GraduationCap, Users } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatCurrency } from '../../lib/format';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';

export const AdminDashboardPage: React.FC = () => {
  const state = useApi(() => adminApi.dashboard());
  return (
    <div className="space-y-6">
      <PageHeader title="Admin Dashboard" description="Students, teachers, groups and courses." />
      <AsyncView state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title="Students" value={d.studentsCount} icon={<GraduationCap className="h-5 w-5" />} />
              <StatCard title="Teachers" value={d.teachersCount} icon={<Users className="h-5 w-5" />} accent="sky" />
              <StatCard title="Groups" value={d.groupsCount} icon={<FolderKanban className="h-5 w-5" />} accent="emerald" />
              <StatCard title="Courses" value={d.coursesCount} subtitle={`${d.lessonsCount} lessons`} icon={<BookOpen className="h-5 w-5" />} accent="amber" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard title="Revenue" value={formatCurrency(d.finance.totalRevenue)} icon={<DollarSign className="h-5 w-5" />} accent="emerald" />
              <StatCard title="Expenses" value={formatCurrency(d.finance.totalExpenses)} icon={<DollarSign className="h-5 w-5" />} accent="rose" />
              <StatCard title="Outstanding debt" value={formatCurrency(d.finance.outstandingDebt)} icon={<DollarSign className="h-5 w-5" />} accent="amber" />
            </div>
            <FinanceChart data={d.finance.monthly} />
          </>
        )}
      </AsyncView>
    </div>
  );
};
