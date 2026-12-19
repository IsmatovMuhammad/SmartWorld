import React from 'react';
import { Settings } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { SystemSettingRecord } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const SuperAdminSettingsPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => superAdminApi.settings());
  const columns: Column<SystemSettingRecord>[] = [
    { key: 'key', header: t('col.key'), render: (s) => <span className="font-mono text-xs">{s.key}</span> },
    { key: 'value', header: t('col.value'), render: (s) => s.value },
    { key: 'cat', header: t('col.category'), render: (s) => s.category },
    { key: 'desc', header: t('col.description'), render: (s) => s.description ?? t('common.dash') },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.settings.title')} description={t('superadmin.settings.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(s) => s.id}
            empty={{ icon: <Settings className="h-6 w-6" />, title: t('empty.settings.title'), description: t('empty.settings.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
