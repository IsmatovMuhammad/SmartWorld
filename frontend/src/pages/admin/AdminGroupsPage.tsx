import React, { useState } from 'react';
import { Pencil, Plus, Trash2, UserMinus, Users } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { extractApiError } from '../../lib/axios';
import { useToast } from '../../context/ToastContext';
import { CEFR_LEVELS, type Course, type Group, type ManagedUser } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, Checkbox, FormSelect, PageHeader } from '../../components/ui/PageParts';

interface GroupForm {
  id?: string;
  name: string;
  courseId: string;
  teacherId: string;
  levelName: string;
  maxCapacity: number;
  startDate: string;
  isActive: boolean;
}

export const AdminGroupsPage: React.FC = () => {
  const { toast } = useToast();
  const state = useApi(async () => {
    const [groups, courses, teachers, students] = await Promise.all([
      adminApi.groups(),
      adminApi.courses(),
      adminApi.teachers(),
      adminApi.students(),
    ]);
    return { groups, courses, teachers, students };
  });
  const [form, setForm] = useState<GroupForm | null>(null);
  const [membersOf, setMembersOf] = useState<Group | null>(null);
  const [pick, setPick] = useState('');
  const [deleting, setDeleting] = useState<Group | null>(null);
  const [saving, setSaving] = useState(false);

  const setGroups = (fn: (g: Group[]) => Group[]) => state.data && state.setData({ ...state.data, groups: fn(state.data.groups) });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        courseId: form.courseId,
        teacherId: form.teacherId,
        levelName: form.levelName || undefined,
        maxCapacity: Number(form.maxCapacity),
        startDate: form.startDate || undefined,
        isActive: form.isActive,
      };
      if (form.id) {
        const g = await adminApi.updateGroup(form.id, payload);
        setGroups((list) => list.map((x) => (x.id === g.id ? g : x)));
      } else {
        const g = await adminApi.createGroup(payload);
        setGroups((list) => [...list, g]);
      }
      toast('Group saved', 'success');
      setForm(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateMembers = (g: Group) => {
    setGroups((list) => list.map((x) => (x.id === g.id ? g : x)));
    setMembersOf(g);
  };

  const addMember = async () => {
    if (!membersOf || !pick) return;
    try {
      updateMembers(await adminApi.addMember(membersOf.id, pick));
      setPick('');
      toast('Student added', 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const removeMember = async (studentId: string) => {
    if (!membersOf) return;
    try {
      updateMembers(await adminApi.removeMember(membersOf.id, studentId));
      toast('Student removed', 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await adminApi.deleteGroup(deleting.id);
      setGroups((list) => list.filter((g) => g.id !== deleting.id));
      toast('Group deleted', 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const openNew = (courses: Course[], teachers: ManagedUser[]) =>
    setForm({
      name: '',
      courseId: courses[0]?.id ?? '',
      teacherId: teachers[0]?.id ?? '',
      levelName: '',
      maxCapacity: 20,
      startDate: new Date().toISOString().slice(0, 10),
      isActive: true,
    });

  const columns: Column<Group>[] = [
    { key: 'name', header: 'Group', render: (g) => <div><p className="font-semibold">{g.name}</p><p className="text-xs text-slate-500">{g.courseTitle}</p></div> },
    { key: 'level', header: 'Level', render: (g) => <Badge variant="indigo">{g.levelName}</Badge> },
    { key: 'teacher', header: 'Teacher', render: (g) => g.teacherName },
    { key: 'size', header: 'Students', render: (g) => `${g.studentsCount} / ${g.maxCapacity}` },
    { key: 'status', header: 'Status', render: (g) => <Badge variant={g.isActive ? 'emerald' : 'rose'}>{g.isActive ? 'Active' : 'Inactive'}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      render: (g) => (
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setMembersOf(g)}><Users className="h-3.5 w-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => setForm({ id: g.id, name: g.name, courseId: g.courseId, teacherId: g.teacherId, levelName: g.levelName, maxCapacity: g.maxCapacity, startDate: g.startDate, isActive: g.isActive })}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting(g)}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AsyncView state={state}>
        {({ groups, courses, teachers, students }) => (
          <>
            <PageHeader
              title="Groups"
              description="Create groups, assign a course and a teacher, and manage students."
              actions={
                <Button
                  leftIcon={<Plus className="h-4 w-4" />}
                  disabled={courses.length === 0 || teachers.length === 0}
                  title={courses.length === 0 || teachers.length === 0 ? 'Create a course and a teacher first' : undefined}
                  onClick={() => openNew(courses, teachers)}
                >
                  New group
                </Button>
              }
            />
            {(courses.length === 0 || teachers.length === 0) && (
              <p className="text-xs text-amber-600">To create a group you need at least one course and one teacher.</p>
            )}
            <DataTable data={groups} columns={columns} keyExtractor={(g) => g.id} emptyTitle="No data yet" emptyDescription="No groups have been created." />

            <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Edit group' : 'New group'}>
              {form && (
                <form onSubmit={submit} className="space-y-4">
                  <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  <FormSelect label="Course" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.levelTag})</option>)}
                  </FormSelect>
                  <FormSelect label="Teacher" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                  </FormSelect>
                  <FormSelect label="Level" value={form.levelName} onChange={(e) => setForm({ ...form, levelName: e.target.value })}>
                    <option value="">Same as course</option>
                    {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </FormSelect>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input label="Capacity" type="number" min={1} max={200} value={form.maxCapacity} onChange={(e) => setForm({ ...form, maxCapacity: Number(e.target.value) })} />
                    <Input label="Start date" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                  </div>
                  <Checkbox label="Active" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
                    <Button type="submit" isLoading={saving}>Save</Button>
                  </div>
                </form>
              )}
            </Modal>

            <Modal open={Boolean(membersOf)} onClose={() => setMembersOf(null)} title={`Students of ${membersOf?.name ?? ''}`} maxWidth="lg">
              {membersOf && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <select
                      value={pick}
                      onChange={(e) => setPick(e.target.value)}
                      className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="">Select a student…</option>
                      {students
                        .filter((s) => s.isActive && !membersOf.members.some((m) => m.studentId === s.id))
                        .map((s) => <option key={s.id} value={s.id}>{s.fullName} — {s.email}</option>)}
                    </select>
                    <Button disabled={!pick} onClick={() => void addMember()}>Add</Button>
                  </div>
                  {membersOf.members.length === 0 && <p className="text-sm text-slate-500">No students yet</p>}
                  {membersOf.members.map((m) => (
                    <div key={m.studentId} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
                      <span>{m.fullName} <span className="text-xs text-slate-500">{m.email}</span></span>
                      <Button size="sm" variant="ghost" leftIcon={<UserMinus className="h-3.5 w-3.5" />} onClick={() => void removeMember(m.studentId)}>Remove</Button>
                    </div>
                  ))}
                </div>
              )}
            </Modal>
          </>
        )}
      </AsyncView>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete group"
        message={`Delete group "${deleting?.name ?? ''}"? Its students will be removed from it.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
