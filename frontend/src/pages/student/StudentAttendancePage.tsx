import React from 'react';
import { CalendarCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { AttendanceTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentAttendancePage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => studentApi.attendance());
  return (
    <div className="space-y-6">
      <PageHeader title={t('student.attendance.title')} description={t('student.attendance.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <AttendanceTable
            data={list}
            showStudent={false}
            empty={{ icon: <CalendarCheck className="h-6 w-6" />, title: t('empty.attendance.student.title'), description: t('empty.attendance.student.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
