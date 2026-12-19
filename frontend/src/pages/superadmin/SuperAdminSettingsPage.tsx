import React from 'react';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { SystemSettingRecord } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

const columns: Column<SystemSettingRecord>[] = [
  { key: 'key', header: 'Key', render: (s) => <span className="font-mono text-xs">{s.key}</span> },
  { key: 'value', header: 'Value', render: (s) => s.value },
  { key: 'cat', header: 'Category', render: (s) => s.category },
  { key: 'desc', header: 'Description', render: (s) => s.description ?? '—' },
];

export const SuperAdminSettingsPage: React.FC = () => {
  const state = useApi(() => superAdminApi.settings());
  return (
    <div className="space-y-6">
      <PageHeader title="System Settings" description="Settings stored in the database." />
      <AsyncView state={state}>
        {(list) => <DataTable data={list} columns={columns} keyExtractor={(s) => s.id} emptyTitle="No data yet" emptyDescription="No system settings are stored." />}
      </AsyncView>
    </div>
  );
};
