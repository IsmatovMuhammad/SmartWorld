import React from 'react';
import { ClipboardList } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { hasTranslation } from '../../i18n';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { AuditLogRecord } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const SuperAdminAuditLogsPage: React.FC = () => {
  const { t, tx, fmt } = useLanguage();
  const state = useApi(() => superAdminApi.auditLogs());
  // The server stores details as JSON with English property names; show them as translated "label: value" pairs.
  const details = (summary?: string | null) => {
    if (!summary) return t('common.dash');
    try {
      const obj = JSON.parse(summary) as Record<string, unknown>;
      return Object.entries(obj)
        .map(([key, value]) => {
          const fieldKey = `field.${key.charAt(0).toUpperCase()}${key.slice(1)}`;
          const label = hasTranslation(fieldKey) ? tx(fieldKey) : key;
          const shown = typeof value === 'boolean' ? (value ? t('common.yes') : t('common.no')) : String(value ?? t('common.dash'));
          return `${label}: ${shown}`;
        })
        .join(' · ');
    } catch {
      return summary;
    }
  };
  const columns: Column<AuditLogRecord>[] = [
    { key: 'time', header: t('col.time'), render: (a) => fmt.dateTime(a.timestamp) },
    { key: 'user', header: t('col.user'), render: (a) => a.userEmail ?? t('common.dash') },
    { key: 'action', header: t('col.action'), render: (a) => <Badge variant="indigo">{tx(`enum.auditAction.${a.action}`)}</Badge> },
    { key: 'entity', header: t('col.entity'), render: (a) => tx(`entity.${a.entityName}`) },
    { key: 'details', header: t('col.details'), render: (a) => <span className="text-xs break-all">{details(a.summary)}</span> },
    { key: 'ip', header: t('col.ip'), render: (a) => a.ipAddress ?? t('common.dash') },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.audit.title')} description={t('superadmin.audit.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(a) => a.id}
            pageSize={15}
            searchPlaceholder={t('superadmin.audit.search')}
            searchFilter={(a, q) => (a.userEmail ?? '').toLowerCase().includes(q) || tx(`entity.${a.entityName}`).toLowerCase().includes(q) || tx(`enum.auditAction.${a.action}`).toLowerCase().includes(q)}
            empty={{ icon: <ClipboardList className="h-6 w-6" />, title: t('empty.audit.title'), description: t('empty.audit.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
