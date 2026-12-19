import React from 'react';
import { DollarSign, TrendingUp } from 'lucide-react';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatCurrency } from '../../lib/format';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';

export const SuperAdminFinancePage: React.FC = () => {
  const state = useApi(() => superAdminApi.finance());
  return (
    <div className="space-y-6">
      <PageHeader title="Financial Statistics" description="Totals from recorded payments and expenses." />
      <AsyncView state={state}>
        {(f) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard title="Revenue" value={formatCurrency(f.totalRevenue)} subtitle={`${f.paymentsCount} payments`} icon={<DollarSign className="h-5 w-5" />} accent="emerald" />
              <StatCard title="Expenses" value={formatCurrency(f.totalExpenses)} subtitle={`${f.expensesCount} expenses`} icon={<DollarSign className="h-5 w-5" />} accent="rose" />
              <StatCard title="Net Profit" value={formatCurrency(f.netProfit)} icon={<TrendingUp className="h-5 w-5" />} />
              <StatCard title="Outstanding Debt" value={formatCurrency(f.outstandingDebt)} icon={<DollarSign className="h-5 w-5" />} accent="amber" />
            </div>
            <FinanceChart data={f.monthly} />
          </>
        )}
      </AsyncView>
    </div>
  );
};
