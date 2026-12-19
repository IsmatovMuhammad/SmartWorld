import React from 'react';
import { Award } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { CertificateRecord } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentCertificatesPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => studentApi.certificates());
  const columns: Column<CertificateRecord>[] = [
    { key: 'num', header: t('col.certificate'), render: (c) => <span className="font-mono text-xs">{c.certificateNumber}</span> },
    { key: 'course', header: t('col.course'), render: (c) => c.courseTitle },
    { key: 'level', header: t('col.level'), render: (c) => <Badge variant="indigo">{c.levelTag}</Badge> },
    { key: 'score', header: t('col.finalScore'), render: (c) => `${Math.round(c.finalScorePercent)}%` },
    { key: 'date', header: t('col.issued'), render: (c) => fmt.date(c.issuedAt) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={t('student.certificates.title')} description={t('student.certificates.subtitle')} />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(c) => c.id}
            empty={{ icon: <Award className="h-6 w-6" />, title: t('empty.certificates.title'), description: t('empty.certificates.desc') }}
          />
        )}
      </AsyncView>
    </div>
  );
};
