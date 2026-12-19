import React from 'react';
import { Receipt } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ExpensesTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const AdminExpensesPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => adminApi.expenses());
  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.expenses.title')} description={t('admin.expenses.subtitle')} />
      <AsyncView state={state}>
        {(list) => <ExpensesTable data={list} empty={{ icon: <Receipt className="h-6 w-6" />, title: t('empty.expenses.title'), description: t('empty.expenses.desc') }} />}
      </AsyncView>
    </div>
  );
};
