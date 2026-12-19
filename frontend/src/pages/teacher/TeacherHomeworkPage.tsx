import React from 'react';
import { ClipboardList } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { HomeworkTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const TeacherHomeworkPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => teacherApi.homework());
  return (
    <div className="space-y-6">
      <PageHeader title={t('teacher.homework.title')} description={t('teacher.homework.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <HomeworkTable
            data={list}
            empty={{ icon: <ClipboardList className="h-6 w-6" />, title: t('empty.homework.teacher.title'), description: t('empty.homework.teacher.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
