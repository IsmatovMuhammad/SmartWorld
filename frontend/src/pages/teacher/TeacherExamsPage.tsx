import React from 'react';
import { FileCheck2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ExamsTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const TeacherExamsPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => teacherApi.exams());
  return (
    <div className="space-y-6">
      <PageHeader title={t('teacher.exams.title')} description={t('teacher.exams.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <ExamsTable
            data={list}
            empty={{ icon: <FileCheck2 className="h-6 w-6" />, title: t('empty.exams.teacher.title'), description: t('empty.exams.teacher.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
