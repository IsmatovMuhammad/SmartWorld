import React from 'react';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { AuditLogRecord } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

const columns: Column<AuditLogRecord>[] = [
  { key: 'time', header: 'Time', render: (a) => new Date(a.timestamp).toLocaleString() },
  { key: 'user', header: 'User', render: (a) => a.userEmail ?? '—' },
  { key: 'action', header: 'Action', render: (a) => <Badge variant="indigo">{a.action}</Badge> },
  { key: 'entity', header: 'Entity', render: (a) => a.entityName },
  { key: 'details', header: 'Details', render: (a) => <span className="font-mono text-[11px]">{a.summary ?? '—'}</span> },
  { key: 'ip', header: 'IP', render: (a) => a.ipAddress ?? '—' },
];

export const SuperAdminAuditLogsPage: React.FC = () => {
  const state = useApi(() => superAdminApi.auditLogs());
  return (
    <div className="space-y-6">
      <PageHeader title="Audit Logs" description="Create / update / delete actions performed by administrators." />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(a) => a.id}
            pageSize={15}
            searchFilter={(a, q) => (a.userEmail ?? '').toLowerCase().includes(q) || a.entityName.toLowerCase().includes(q) || a.action.toLowerCase().includes(q)}
            emptyTitle="No data yet"
            emptyDescription="No actions have been logged yet."
          />
        )}
      </AsyncView>
    </div>
  );
};
