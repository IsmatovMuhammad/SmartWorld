import React from 'react';
import { FileCheck2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ExamsTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentExamsPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => studentApi.exams());
  return (
    <div className="space-y-6">
      <PageHeader title={t('student.exams.title')} description={t('student.exams.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <ExamsTable
            data={list}
            studentView
            empty={{ icon: <FileCheck2 className="h-6 w-6" />, title: t('empty.exams.student.title'), description: t('empty.exams.student.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
