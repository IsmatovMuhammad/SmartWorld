import React from 'react';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { HomeworkTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentHomeworkPage: React.FC = () => {
  const state = useApi(() => studentApi.homework());
  return (
    <div className="space-y-6">
      <PageHeader title="Homework" description="Homework assigned to your groups." />
      <AsyncView state={state}>{(list) => <HomeworkTable data={list} studentView />}</AsyncView>
    </div>
  );
};
