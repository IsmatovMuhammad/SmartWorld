import React from 'react';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatCurrency } from '../../lib/format';
import { Card } from '../../components/ui/Card';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';

export const AdminReportsPage: React.FC = () => {
  const state = useApi(() => adminApi.dashboard());
  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Figures computed from the database." />
      <AsyncView state={state}>
        {(d) => (
          <>
            <Card>
              <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['Students', d.studentsCount],
                  ['Teachers', d.teachersCount],
                  ['Groups', d.groupsCount],
                  ['Courses', d.coursesCount],
                  ['Lessons', d.lessonsCount],
                  ['Payments', d.finance.paymentsCount],
                  ['Revenue', formatCurrency(d.finance.totalRevenue)],
                  ['Net profit', formatCurrency(d.finance.netProfit)],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                    <dt className="text-xs text-slate-500">{k}</dt>
                    <dd className="text-lg font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <FinanceChart data={d.finance.monthly} />
          </>
        )}
      </AsyncView>
    </div>
  );
};
