import React from 'react';
import { Building2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { Branch } from '../../types';
import { Badge } from '../ui/Badge';
import { DataTable, type Column } from '../ui/DataTable';

interface Props {
  data: Branch[];
  actions?: (b: Branch) => React.ReactNode;
  /** Shown as the empty-state button (SuperAdmin only). */
  onCreate?: () => void;
}

export const BranchesTable: React.FC<Props> = ({ data, actions, onCreate }) => {
  const { t } = useLanguage();
  const columns: Column<Branch>[] = [
    { key: 'name', header: t('col.branch'), render: (b) => <div><p className="font-semibold">{b.name}</p><p className="text-xs text-slate-500">{b.code}</p></div> },
    { key: 'address', header: t('col.address'), render: (b) => b.address || t('common.dash') },
    { key: 'contact', header: t('col.contact'), render: (b) => [b.phone, b.email].filter(Boolean).join(' · ') || t('common.dash') },
    { key: 'people', header: t('col.studentsTeachers'), render: (b) => `${b.studentsCount} / ${b.teachersCount}` },
    { key: 'status', header: t('col.status'), render: (b) => <Badge variant={b.isActive ? 'emerald' : 'rose'}>{b.isActive ? t('common.active') : t('common.inactive')}</Badge> },
    ...(actions ? [{ key: 'actions', header: t('col.actions'), render: actions }] : []),
  ];
  return (
    <DataTable
      data={data}
      columns={columns}
      keyExtractor={(b) => b.id}
      empty={{
        icon: <Building2 className="h-6 w-6" />,
        title: t('empty.branches.title'),
        description: onCreate ? t('empty.branches.descSuperAdmin') : t('empty.branches.descAdmin'),
        actionLabel: onCreate ? t('branches.new') : undefined,
        onAction: onCreate,
      }}
    />
  );
};
