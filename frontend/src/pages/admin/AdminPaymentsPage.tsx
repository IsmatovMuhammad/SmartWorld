import React from 'react';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { PaymentsTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const AdminPaymentsPage: React.FC = () => {
  const state = useApi(() => adminApi.payments());
  return (
    <div className="space-y-6">
      <PageHeader title="Payments" description="Recorded student payments." />
      <AsyncView state={state}>{(list) => <PaymentsTable data={list} />}</AsyncView>
    </div>
  );
};
