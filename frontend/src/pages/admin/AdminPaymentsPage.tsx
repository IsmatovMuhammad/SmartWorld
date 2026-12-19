import React from 'react';
import { CreditCard } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { PaymentsTable } from '../../components/records/RecordTables';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const AdminPaymentsPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => adminApi.payments());
  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.payments.title')} description={t('admin.payments.subtitle')} />
      <AsyncView state={state}>
        {(list) => <PaymentsTable data={list} empty={{ icon: <CreditCard className="h-6 w-6" />, title: t('empty.payments.title'), description: t('empty.payments.desc') }} />}
      </AsyncView>
    </div>
  );
};
