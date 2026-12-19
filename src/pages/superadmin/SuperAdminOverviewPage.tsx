import React from 'react';
import { Building2, DollarSign, FolderKanban, GraduationCap, TrendingUp, UserCog, Users } from 'lucide-react';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatCurrency } from '../../lib/format';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';

export const SuperAdminOverviewPage: React.FC = () => {
  const state = useApi(() => superAdminApi.overview());
  return (
    <div className="space-y-6">
      <PageHeader title="System Overview" description="Institution-wide figures computed from the database." />
      <AsyncView state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title="Total Students" value={d.studentsCount} subtitle={`${d.teachersCount} teachers · ${d.adminsCount} admins`} icon={<GraduationCap className="h-5 w-5" />} />
              <StatCard title="Branches & Groups" value={`${d.branchesCount} / ${d.groupsCount}`} subtitle={`${d.coursesCount} courses`} icon={<Building2 className="h-5 w-5" />} accent="sky" />
              <StatCard title="Net Profit" value={formatCurrency(d.finance.netProfit)} subtitle={`Revenue ${formatCurrency(d.finance.totalRevenue)} − Expenses ${formatCurrency(d.finance.totalExpenses)}`} icon={<TrendingUp className="h-5 w-5" />} accent="emerald" />
              <StatCard title="Outstanding Student Debt" value={formatCurrency(d.finance.outstandingDebt)} icon={<DollarSign className="h-5 w-5" />} accent="amber" />
            </div>
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8"><FinanceChart data={d.finance.monthly} /></div>
              <Card className="space-y-3 lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Organization</h2>
                  <UserCog className="h-4 w-4 text-slate-400" />
                </div>
                {[
                  [<Users key="a" className="h-4 w-4" />, 'Admins', d.adminsCount],
                  [<Users key="t" className="h-4 w-4" />, 'Teachers', d.teachersCount],
                  [<FolderKanban key="g" className="h-4 w-4" />, 'Groups', d.groupsCount],
                  [<GraduationCap key="e" className="h-4 w-4" />, 'Exercises', d.exercisesCount],
                ].map(([icon, label, value]) => (
                  <div key={String(label)} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950/60">
                    <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">{icon} {label}</span>
                    <Badge variant="indigo">{value as number}</Badge>
                  </div>
                ))}
              </Card>
            </div>
          </>
        )}
      </AsyncView>
    </div>
  );
};
