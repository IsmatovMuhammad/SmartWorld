import React from 'react';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { HomeworkTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const TeacherHomeworkPage: React.FC = () => {
  const state = useApi(() => teacherApi.homework());
  return (
    <div className="space-y-6">
      <PageHeader title="Homework" description="Homework of your groups." />
      <AsyncView state={state}>{(list) => <HomeworkTable data={list} />}</AsyncView>
    </div>
  );
};
