import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { TranslationKey } from '../../i18n';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { SystemUser } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const SuperAdminRolesUsersPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => superAdminApi.users());
  const roleName = (r: string) => t(`role.${r}` as TranslationKey);
  const columns: Column<SystemUser>[] = [
    { key: 'name', header: t('col.user'), render: (u) => <div><p className="font-semibold">{u.fullName}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
    { key: 'role', header: t('col.role'), render: (u) => <Badge variant="indigo">{roleName(u.role)}</Badge> },
    { key: 'status', header: t('col.account'), render: (u) => <Badge variant={u.isActive ? 'emerald' : 'rose'}>{u.isActive ? t('common.active') : t('common.inactive')}</Badge> },
    { key: 'created', header: t('col.created'), render: (u) => fmt.date(u.createdAt) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.users.title')} description={t('superadmin.users.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(u) => u.userId}
            searchPlaceholder={t('superadmin.users.search')}
            searchFilter={(u, q) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || roleName(u.role).toLowerCase().includes(q)}
            empty={{ icon: <ShieldCheck className="h-6 w-6" />, title: t('empty.users.title'), description: t('empty.users.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
