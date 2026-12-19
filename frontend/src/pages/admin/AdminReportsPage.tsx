import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { Card } from '../../components/ui/Card';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';

export const AdminReportsPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => adminApi.dashboard());
  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.reports.title')} description={t('admin.reports.subtitle')} />
      <AsyncView state={state}>
        {(d) => (
          <>
            <Card>
              <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                {[
                  [t('stat.students'), fmt.number(d.studentsCount)],
                  [t('stat.teachers'), fmt.number(d.teachersCount)],
                  [t('stat.groups'), fmt.number(d.groupsCount)],
                  [t('stat.courses'), fmt.number(d.coursesCount)],
                  [t('stat.lessons'), fmt.number(d.lessonsCount)],
                  [t('stat.payments'), fmt.number(d.finance.paymentsCount)],
                  [t('finance.revenue'), fmt.currency(d.finance.totalRevenue)],
                  [t('finance.netProfit'), fmt.currency(d.finance.netProfit)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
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
