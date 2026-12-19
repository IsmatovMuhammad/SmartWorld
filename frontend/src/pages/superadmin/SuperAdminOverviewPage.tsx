import React from 'react';
import { Building2, DollarSign, FolderKanban, GraduationCap, Sparkles, TrendingUp, UserCog, Users } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';

export const SuperAdminOverviewPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => superAdminApi.overview());
  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.overview.title')} description={t('superadmin.overview.subtitle')} />
      <AsyncView state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title={t('superadmin.overview.students')} value={fmt.number(d.studentsCount)} subtitle={t('superadmin.overview.staff', { teachers: d.teachersCount, admins: d.adminsCount })} icon={<GraduationCap className="h-5 w-5" />} />
              <StatCard title={t('superadmin.overview.branchesGroups')} value={`${d.branchesCount} / ${d.groupsCount}`} subtitle={t('superadmin.overview.courses', { n: d.coursesCount })} icon={<Building2 className="h-5 w-5" />} accent="sky" />
              <StatCard title={t('finance.netProfit')} value={fmt.currency(d.finance.netProfit)} subtitle={t('superadmin.overview.profitHint', { revenue: fmt.currency(d.finance.totalRevenue), expenses: fmt.currency(d.finance.totalExpenses) })} icon={<TrendingUp className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('finance.debt')} value={fmt.currency(d.finance.outstandingDebt)} icon={<DollarSign className="h-5 w-5" />} accent="amber" />
            </div>
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8"><FinanceChart data={d.finance.monthly} /></div>
              <Card className="space-y-3 lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t('superadmin.overview.organization')}</h2>
                  <UserCog className="h-4 w-4 text-slate-400" />
                </div>
                {[
                  [<Users key="a" className="h-4 w-4" />, t('stat.admins'), d.adminsCount],
                  [<Users key="t" className="h-4 w-4" />, t('stat.teachers'), d.teachersCount],
                  [<FolderKanban key="g" className="h-4 w-4" />, t('stat.groups'), d.groupsCount],
                  [<Sparkles key="e" className="h-4 w-4" />, t('stat.exercises'), d.exercisesCount],
                ].map(([icon, label, value]) => (
                  <div key={String(label)} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950/60">
                    <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">{icon} {label}</span>
                    <Badge variant="indigo">{fmt.number(value as number)}</Badge>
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
