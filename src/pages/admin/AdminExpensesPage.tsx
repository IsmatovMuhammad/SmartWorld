import React from 'react';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ExpensesTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const AdminExpensesPage: React.FC = () => {
  const state = useApi(() => adminApi.expenses());
  return (
    <div className="space-y-6">
      <PageHeader title="Expenses" description="Recorded expenses." />
      <AsyncView state={state}>{(list) => <ExpensesTable data={list} />}</AsyncView>
    </div>
  );
};
