import React from 'react';
import { DollarSign, GraduationCap, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { PendingTopUpsNotice } from '../../components/records/PendingTopUpsNotice';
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
            <PendingTopUpsNotice count={d.finance.pendingTopUps} />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title={t('stat.students')} value={fmt.number(d.studentsCount)} icon={<GraduationCap className="h-5 w-5" />} />
              <StatCard title={t('finance.revenue')} value={fmt.currency(d.finance.totalRevenue)} icon={<DollarSign className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('finance.expenses')} value={fmt.currency(d.finance.totalExpenses)} icon={<DollarSign className="h-5 w-5" />} accent="rose" />
              <StatCard title={t('finance.netProfit')} value={fmt.currency(d.finance.netProfit)} icon={<TrendingUp className="h-5 w-5" />} accent="sky" />
            </div>
            <FinanceChart data={d.finance.monthly} />
          </>
        )}
      </AsyncView>
    </div>
  );
};
