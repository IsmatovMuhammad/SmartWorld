import React, { useEffect, useState } from 'react';
import { FolderKanban, Search, UserMinus, UserPlus } from 'lucide-react';
import { teacherApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { extractApiError } from '../../lib/axios';
import { useToast } from '../../context/ToastContext';
import type { Group, StudentLookup } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const TeacherGroupsPage: React.FC = () => {
  const { toast } = useToast();
  const state = useApi(() => teacherApi.groups());
  const [addTo, setAddTo] = useState<Group | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StudentLookup[]>([]);
  const [removing, setRemoving] = useState<{ group: Group; studentId: string; name: string } | null>(null);

  useEffect(() => {
    if (!addTo || query.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = window.setTimeout(() => {
      teacherApi.searchStudents(query.trim()).then(setResults).catch(() => setResults([]));
    }, 250);
    return () => window.clearTimeout(t);
  }, [query, addTo]);

  const replaceGroup = (g: Group) => state.setData((state.data ?? []).map((x) => (x.id === g.id ? g : x)));

  const add = async (studentId: string) => {
    if (!addTo) return;
    try {
      const g = await teacherApi.addMember(addTo.id, studentId);
      replaceGroup(g);
      setAddTo(g);
      toast('Student added to group', 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const remove = async () => {
    if (!removing) return;
    try {
      replaceGroup(await teacherApi.removeMember(removing.group.id, removing.studentId));
      toast('Student removed from group', 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setRemoving(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="My Groups" description="Add students to your groups or remove them." />
      <AsyncView state={state}>
        {(groups) =>
          groups.length === 0 ? (
            <EmptyState icon={<FolderKanban className="h-6 w-6" />} title="No data yet" description="You have no groups yet. An administrator assigns groups to teachers." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {groups.map((g) => (
                <Card key={g.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{g.name}</h2>
                      <p className="text-xs text-slate-500">{g.courseTitle} · {g.studentsCount}/{g.maxCapacity} students</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="indigo">{g.levelName}</Badge>
                      {!g.isActive && <Badge variant="rose">Inactive</Badge>}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {g.members.length === 0 && <p className="text-xs text-slate-500">No students yet</p>}
                    {g.members.map((m) => (
                      <div key={m.studentId} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
                        <span>{m.fullName} <span className="text-xs text-slate-500">{m.email}</span></span>
                        <Button size="sm" variant="ghost" onClick={() => setRemoving({ group: g, studentId: m.studentId, name: m.fullName })} leftIcon={<UserMinus className="h-3.5 w-3.5" />}>
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button size="sm" variant="outline" onClick={() => { setAddTo(g); setQuery(''); }} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
                    Add student
                  </Button>
                </Card>
              ))}
            </div>
          )
        }
      </AsyncView>

      <Modal open={Boolean(addTo)} onClose={() => setAddTo(null)} title={`Add student to ${addTo?.name ?? ''}`}>
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email (min. 2 characters)"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          {query.trim().length >= 2 && results.length === 0 && <p className="text-xs text-slate-500">No students found</p>}
          {results.map((s) => {
            const already = addTo?.members.some((m) => m.studentId === s.id);
            return (
              <div key={s.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
                <span>{s.fullName} <span className="text-xs text-slate-500">{s.email}</span></span>
                <Button size="sm" disabled={already} onClick={() => void add(s.id)}>{already ? 'In group' : 'Add'}</Button>
              </div>
            );
          })}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove student"
        message={`Remove ${removing?.name ?? ''} from ${removing?.group.name ?? ''}?`}
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => void remove()}
      />
    </div>
  );
};
