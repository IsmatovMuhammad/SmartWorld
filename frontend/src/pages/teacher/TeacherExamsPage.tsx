import React from 'react';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ExamsTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const TeacherExamsPage: React.FC = () => {
  const state = useApi(() => teacherApi.exams());
  return (
    <div className="space-y-6">
      <PageHeader title="Exams" description="Exams of your groups." />
      <AsyncView state={state}>{(list) => <ExamsTable data={list} />}</AsyncView>
    </div>
  );
};
