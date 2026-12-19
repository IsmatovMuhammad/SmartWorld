import React from 'react';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { AttendanceTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const TeacherAttendancePage: React.FC = () => {
  const state = useApi(() => teacherApi.attendance());
  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description="Attendance records of your groups." />
      <AsyncView state={state}>{(list) => <AttendanceTable data={list} />}</AsyncView>
    </div>
  );
};
