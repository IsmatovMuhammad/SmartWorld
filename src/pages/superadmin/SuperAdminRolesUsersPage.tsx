import React from 'react';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatDate } from '../../lib/format';
import type { SystemUser } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

const columns: Column<SystemUser>[] = [
  { key: 'name', header: 'User', render: (u) => <div><p className="font-semibold">{u.fullName}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
  { key: 'role', header: 'Role', render: (u) => <Badge variant="indigo">{u.role}</Badge> },
  { key: 'status', header: 'Account', render: (u) => <Badge variant={u.isActive ? 'emerald' : 'rose'}>{u.isActive ? 'Active' : 'Inactive'}</Badge> },
  { key: 'created', header: 'Created', render: (u) => formatDate(u.createdAt) },
];

export const SuperAdminRolesUsersPage: React.FC = () => {
  const state = useApi(() => superAdminApi.users());
  return (
    <div className="space-y-6">
      <PageHeader title="Users & Roles" description="All accounts in the system. There is exactly one SuperAdmin." />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(u) => u.userId}
            searchFilter={(u, q) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q)}
            emptyTitle="No data yet"
          />
        )}
      </AsyncView>
    </div>
  );
};
