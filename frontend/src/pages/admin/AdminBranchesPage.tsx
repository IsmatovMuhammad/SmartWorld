import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { branchApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { BranchesTable } from '../../components/records/BranchesTable';

export const AdminBranchesPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => branchApi.list());
  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.branches.title')} description={t('admin.branches.subtitle')} />
      <AsyncView state={state}>{(list) => <BranchesTable data={list} />}</AsyncView>
    </div>
  );
};
