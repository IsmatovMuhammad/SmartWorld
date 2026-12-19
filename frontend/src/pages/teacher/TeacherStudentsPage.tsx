import React, { useState } from 'react';
import { Eye } from 'lucide-react';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { StudentProfile } from '../../types';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { StudentProfileView } from '../../components/records/StudentProfileView';

export const TeacherStudentsPage: React.FC = () => {
  const state = useApi(() => teacherApi.students());
  const [selected, setSelected] = useState<StudentProfile | null>(null);

  const columns: Column<StudentProfile>[] = [
    { key: 'name', header: 'Student', render: (s) => <div><p className="font-semibold">{s.fullName}</p><p className="text-xs text-slate-500">{s.email}</p></div> },
    { key: 'groups', header: 'Groups', render: (s) => <span className="text-xs">{s.groups.join(', ')}</span> },
    { key: 'progress', header: 'Progress', render: (s) => `${s.progress.progressPercent}%` },
    { key: 'accuracy', header: 'Accuracy', render: (s) => `${s.progress.accuracyPercent}%` },
    { key: 'coins', header: 'Coins', render: (s) => s.progress.totalCoins },
    { key: 'view', header: 'Profile', render: (s) => <Button size="sm" variant="outline" onClick={() => setSelected(s)} leftIcon={<Eye className="h-3.5 w-3.5" />}>View</Button> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Students" description="Students in your groups." />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(s) => s.id}
            searchPlaceholder="Search students..."
            searchFilter={(s, q) => s.fullName.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)}
            emptyTitle="No data yet"
            emptyDescription="There are no students in your groups."
          />
        )}
      </AsyncView>
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.fullName ?? ''} maxWidth="lg">
        {selected && <StudentProfileView profile={selected} />}
      </Modal>
    </div>
  );
};
