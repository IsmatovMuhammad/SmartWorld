import React from 'react';
import { DollarSign, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { cn } from '../../lib/format';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';

export const SuperAdminFinancePage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => superAdminApi.finance());
  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.finance.title')} description={t('superadmin.finance.subtitle')} />
      <AsyncView state={state}>
        {(f) => (
          <>
            <div className={cn('grid gap-4 sm:grid-cols-2', f.outstandingDebt > 0 ? 'xl:grid-cols-4' : 'xl:grid-cols-3')}>
              <StatCard title={t('finance.revenue')} value={fmt.currency(f.totalRevenue)} subtitle={t('superadmin.finance.payments', { n: f.paymentsCount })} icon={<DollarSign className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('finance.expenses')} value={fmt.currency(f.totalExpenses)} subtitle={t('superadmin.finance.expenseCount', { n: f.expensesCount })} icon={<DollarSign className="h-5 w-5" />} accent="rose" />
              <StatCard title={t('finance.netProfit')} value={fmt.currency(f.netProfit)} icon={<TrendingUp className="h-5 w-5" />} />
              {f.outstandingDebt > 0 && <StatCard title={t('finance.debt')} value={fmt.currency(f.outstandingDebt)} icon={<DollarSign className="h-5 w-5" />} accent="amber" />}
            </div>
            <FinanceChart data={f.monthly} />
          </>
        )}
      </AsyncView>
    </div>
  );
};
