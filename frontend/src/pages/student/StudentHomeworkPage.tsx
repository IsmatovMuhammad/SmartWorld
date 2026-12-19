import React from 'react';
import { PartyPopper } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { HomeworkTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentHomeworkPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => studentApi.homework());
  return (
    <div className="space-y-6">
      <PageHeader title={t('student.homework.title')} description={t('student.homework.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <HomeworkTable
            data={list}
            studentView
            empty={{ icon: <PartyPopper className="h-6 w-6" />, title: t('empty.homework.student.title'), description: t('empty.homework.student.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
