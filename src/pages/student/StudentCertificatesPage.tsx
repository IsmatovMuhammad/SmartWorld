import React from 'react';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatDate } from '../../lib/format';
import type { CertificateRecord } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

const columns: Column<CertificateRecord>[] = [
  { key: 'num', header: 'Certificate', render: (c) => <span className="font-mono text-xs">{c.certificateNumber}</span> },
  { key: 'course', header: 'Course', render: (c) => c.courseTitle },
  { key: 'level', header: 'Level', render: (c) => <Badge variant="indigo">{c.levelTag}</Badge> },
  { key: 'score', header: 'Final score', render: (c) => `${Math.round(c.finalScorePercent)}%` },
  { key: 'date', header: 'Issued', render: (c) => formatDate(c.issuedAt) },
];

export const StudentCertificatesPage: React.FC = () => {
  const state = useApi(() => studentApi.certificates());
  return (
    <div className="space-y-6">
      <PageHeader title="Certificates" description="Certificates issued to you." />
      <AsyncView state={state}>
        {(list) => <DataTable data={list} columns={columns} keyExtractor={(c) => c.id} emptyTitle="No data yet" emptyDescription="You have no certificates yet." />}
      </AsyncView>
    </div>
  );
};
