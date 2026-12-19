import React from 'react';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { AttendanceTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentAttendancePage: React.FC = () => {
  const state = useApi(() => studentApi.attendance());
  return (
    <div className="space-y-6">
      <PageHeader title="Attendance" description="Your attendance records." />
      <AsyncView state={state}>{(list) => <AttendanceTable data={list} showStudent={false} />}</AsyncView>
    </div>
  );
};
