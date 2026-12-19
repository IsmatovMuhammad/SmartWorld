import React from 'react';
import { CalendarClock } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ScheduleTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const AdminSchedulesPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => adminApi.schedules());
  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.schedules.title')} description={t('admin.schedules.subtitle')} />
      <AsyncView state={state}>
        {(list) => <ScheduleTable data={list} empty={{ icon: <CalendarClock className="h-6 w-6" />, title: t('empty.schedules.title'), description: t('empty.schedules.desc') }} />}
      </AsyncView>
    </div>
  );
};
