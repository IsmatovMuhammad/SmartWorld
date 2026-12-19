import React from 'react';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ScheduleTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const AdminSchedulesPage: React.FC = () => {
  const state = useApi(() => adminApi.schedules());
  return (
    <div className="space-y-6">
      <PageHeader title="Schedules" description="Class schedules of all groups." />
      <AsyncView state={state}>{(list) => <ScheduleTable data={list} />}</AsyncView>
    </div>
  );
};
