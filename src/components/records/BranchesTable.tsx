import React from 'react';
import type { Branch } from '../../types';
import { Badge } from '../ui/Badge';
import { DataTable, type Column } from '../ui/DataTable';

export const BranchesTable: React.FC<{ data: Branch[]; actions?: (b: Branch) => React.ReactNode }> = ({ data, actions }) => {
  const columns: Column<Branch>[] = [
    { key: 'name', header: 'Branch', render: (b) => <div><p className="font-semibold">{b.name}</p><p className="text-xs text-slate-500">{b.code}</p></div> },
    { key: 'address', header: 'Address', render: (b) => b.address || '—' },
    { key: 'contact', header: 'Contact', render: (b) => [b.phone, b.email].filter(Boolean).join(' · ') || '—' },
    { key: 'people', header: 'Students / Teachers', render: (b) => `${b.studentsCount} / ${b.teachersCount}` },
    { key: 'status', header: 'Status', render: (b) => <Badge variant={b.isActive ? 'emerald' : 'rose'}>{b.isActive ? 'Active' : 'Inactive'}</Badge> },
    ...(actions ? [{ key: 'actions', header: 'Actions', render: actions }] : []),
  ];
  return <DataTable data={data} columns={columns} keyExtractor={(b) => b.id} emptyTitle="No data yet" emptyDescription="No branches have been created." />;
};
