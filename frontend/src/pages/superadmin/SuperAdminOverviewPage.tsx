import React from 'react';
import { Building2, DollarSign, GraduationCap, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { PendingTopUpsNotice } from '../../components/records/PendingTopUpsNotice';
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
            <PendingTopUpsNotice count={d.finance.pendingTopUps} />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title={t('superadmin.overview.students')} value={fmt.number(d.studentsCount)} subtitle={t('superadmin.overview.staff', { admins: d.adminsCount })} icon={<GraduationCap className="h-5 w-5" />} />
              <StatCard title={t('finance.netProfit')} value={fmt.currency(d.finance.netProfit)} subtitle={t('superadmin.overview.profitHint', { revenue: fmt.currency(d.finance.totalRevenue), expenses: fmt.currency(d.finance.totalExpenses) })} icon={<TrendingUp className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('finance.revenue')} value={fmt.currency(d.finance.totalRevenue)} subtitle={t('superadmin.finance.payments', { n: d.finance.paymentsCount })} icon={<DollarSign className="h-5 w-5" />} accent="sky" />
              <StatCard title={t('nav.branches')} value={fmt.number(d.branchesCount)} icon={<Building2 className="h-5 w-5" />} />
            </div>
            <FinanceChart data={d.finance.monthly} />
          </>
        )}
      </AsyncView>
    </div>
  );
};
