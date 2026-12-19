import React from 'react';
import { branchApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { BranchesTable } from '../../components/records/BranchesTable';

export const AdminBranchesPage: React.FC = () => {
  const state = useApi(() => branchApi.list());
  return (
    <div className="space-y-6">
      <PageHeader title="Branches" description="Branches are managed by the SuperAdmin." />
      <AsyncView state={state}>{(list) => <BranchesTable data={list} />}</AsyncView>
    </div>
  );
};
