import React from 'react';
import { CalendarCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { AttendanceTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const TeacherAttendancePage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => teacherApi.attendance());
  return (
    <div className="space-y-6">
      <PageHeader title={t('teacher.attendance.title')} description={t('teacher.attendance.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <AttendanceTable
            data={list}
            empty={{ icon: <CalendarCheck className="h-6 w-6" />, title: t('empty.attendance.teacher.title'), description: t('empty.attendance.teacher.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
