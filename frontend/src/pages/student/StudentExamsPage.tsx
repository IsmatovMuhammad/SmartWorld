import React from 'react';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ExamsTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentExamsPage: React.FC = () => {
  const state = useApi(() => studentApi.exams());
  return (
    <div className="space-y-6">
      <PageHeader title="Exams" description="Exams scheduled for your groups and your results." />
      <AsyncView state={state}>{(list) => <ExamsTable data={list} studentView />}</AsyncView>
    </div>
  );
};
