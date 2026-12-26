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

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;

export const SuperAdminAuditLogsPage: React.FC = () => {
  const { t, tx, fmt } = useLanguage();
  const state = useApi(() => superAdminApi.auditLogs());
  /** A name without a translation is shown as the server sent it. */
  const nameOf = (group: 'entity' | 'enum.auditAction' | 'enum.paymentMethod' | 'enum.expense', name: string) => (hasTranslation(`${group}.${name}`) ? tx(`${group}.${name}`) : name);
  // The server stores details as JSON with English property names; show them as translated "label: value" pairs.
  const details = (summary?: string | null) => {
    if (!summary) return t('common.dash');
    try {
      const obj = JSON.parse(summary) as Record<string, unknown>;
      const text = Object.entries(obj)
        // Internal ids say nothing to a person.
        .filter(([, value]) => !Array.isArray(value) && !GUID.test(String(value)))
        .map(([key, value]) => {
          const fieldKey = `field.${key.charAt(0).toUpperCase()}${key.slice(1)}`;
          const label = hasTranslation(fieldKey) ? tx(fieldKey) : key;
          const shown = typeof value === 'boolean' ? (value ? t('common.yes') : t('common.no')) : key.toLowerCase() === 'method' ? nameOf('enum.paymentMethod', String(value)) : key.toLowerCase() === 'category' ? nameOf('enum.expense', String(value)) : String(value ?? t('common.dash'));
          return `${label}: ${shown}`;
        })
        .join(' · ');
      return text || t('common.dash');
    } catch {
      return summary;
    }
  };
  const columns: Column<AuditLogRecord>[] = [
    { key: 'time', header: t('col.time'), className: 'whitespace-nowrap', render: (a) => fmt.dateTime(a.timestamp) },
    { key: 'user', header: t('col.user'), render: (a) => a.userEmail ?? t('common.dash') },
    { key: 'action', header: t('col.action'), render: (a) => <Badge variant="indigo">{nameOf('enum.auditAction', a.action)}</Badge> },
    { key: 'entity', header: t('col.entity'), render: (a) => nameOf('entity', a.entityName) },
    { key: 'details', header: t('col.details'), render: (a) => <span className="block min-w-56 text-xs break-words">{details(a.summary)}</span> },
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
            searchFilter={(a, q) => (a.userEmail ?? '').toLowerCase().includes(q) || nameOf('entity', a.entityName).toLowerCase().includes(q) || nameOf('enum.auditAction', a.action).toLowerCase().includes(q)}
            empty={{ icon: <ClipboardList className="h-6 w-6" />, title: t('empty.audit.title'), description: t('empty.audit.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
