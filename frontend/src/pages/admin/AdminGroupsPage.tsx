import React, { useState } from 'react';
import { FolderKanban, Pencil, Plus, Trash2, UserMinus, Users } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi, branchApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import { CEFR_LEVELS, type Branch, type Course, type Group, type ManagedUser } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, Checkbox, CourseBadge, FormSelect, PageHeader } from '../../components/ui/PageParts';
import { StudentProfilePanel } from '../../components/records/StudentProfilePanel';

interface GroupForm {
  id?: string;
  name: string;
  courseId: string;
  teacherId: string;
  levelName: string;
  branchId: string;
  maxCapacity: number;
  startDate: string;
  isActive: boolean;
}

export const AdminGroupsPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const state = useApi(async () => {
    const [groups, courses, teachers, students, branches] = await Promise.all([adminApi.groups(), adminApi.courses(), adminApi.teachers(), adminApi.students(), branchApi.list()]);
    return { groups, courses, teachers, students, branches };
  });
  const [form, setForm] = useState<GroupForm | null>(null);
  const [membersOf, setMembersOf] = useState<Group | null>(null);
  const [pick, setPick] = useState('');
  const [deleting, setDeleting] = useState<Group | null>(null);
  const [saving, setSaving] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);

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
        branchId: form.branchId || null,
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
      toast(t('admin.groups.saved'), 'success');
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
      toast(t('admin.groups.memberAdded'), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const removeMember = async (studentId: string) => {
    if (!membersOf) return;
    try {
      updateMembers(await adminApi.removeMember(membersOf.id, studentId));
      toast(t('admin.groups.memberRemoved'), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await adminApi.deleteGroup(deleting.id);
      setGroups((list) => list.filter((g) => g.id !== deleting.id));
      toast(t('admin.groups.deleted'), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const openNew = (courses: Course[], teachers: ManagedUser[], branches: Branch[]) =>
    setForm({ name: '', courseId: courses[0]?.id ?? '', teacherId: teachers[0]?.id ?? '', levelName: '', branchId: branches[0]?.id ?? '', maxCapacity: 15, startDate: new Date().toISOString().slice(0, 10), isActive: true });

  const columns: Column<Group>[] = [
    { key: 'name', header: t('col.group'), render: (g) => <div className="space-y-1"><p className="font-semibold">{g.name}</p><CourseBadge color={g.courseColor}>{g.courseTitle}</CourseBadge></div> },
    { key: 'branch', header: t('col.branch'), render: (g) => g.branchName ?? <span className="text-slate-400">{t('branch.none')}</span> },
    { key: 'level', header: t('col.level'), render: (g) => <Badge variant="indigo">{g.levelName}</Badge> },
    { key: 'teacher', header: t('col.teacher'), render: (g) => g.teacherName },
    { key: 'size', header: t('col.students'), render: (g) => `${g.studentsCount} / ${g.maxCapacity}` },
    { key: 'status', header: t('col.status'), render: (g) => <Badge variant={g.isActive ? 'emerald' : 'rose'}>{g.isActive ? t('common.active') : t('common.inactive')}</Badge> },
    {
      key: 'actions',
      header: t('col.actions'),
      render: (g) => (
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" aria-label={t('admin.groups.members')} title={t('admin.groups.members')} onClick={() => setMembersOf(g)}><Users className="h-3.5 w-3.5" /></Button>
          <Button size="sm" variant="ghost" aria-label={t('common.edit')} title={t('common.edit')}
            onClick={() => setForm({ id: g.id, name: g.name, courseId: g.courseId, teacherId: g.teacherId, levelName: g.levelName, branchId: g.branchId ?? '', maxCapacity: g.maxCapacity, startDate: g.startDate, isActive: g.isActive })}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setDeleting(g)}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AsyncView state={state}>
        {({ groups, courses, teachers, students, branches }) => {
          const missing = courses.length === 0 || teachers.length === 0 || branches.length === 0;
          return (
            <>
              <PageHeader
                title={t('admin.groups.title')}
                description={t('admin.groups.subtitle')}
                actions={
                  <Button leftIcon={<Plus className="h-4 w-4" />} disabled={missing} title={missing ? t('admin.groups.needCourseTeacher') : undefined} onClick={() => openNew(courses, teachers, branches)}>
                    {t('admin.groups.new')}
                  </Button>
                }
              />
              {missing && <p className="text-xs text-amber-600">{t('admin.groups.needCourseTeacher')}</p>}
              <DataTable
                data={groups}
                columns={columns}
                keyExtractor={(g) => g.id}
                searchPlaceholder={t('admin.groups.search')}
                searchFilter={(g, q) => g.name.toLowerCase().includes(q) || g.teacherName.toLowerCase().includes(q) || g.courseTitle.toLowerCase().includes(q)}
                empty={{
                  icon: <FolderKanban className="h-6 w-6" />,
                  title: t('empty.groups.admin.title'),
                  description: missing ? t('admin.groups.needCourseTeacher') : t('empty.groups.admin.desc'),
                  actionLabel: missing ? undefined : t('admin.groups.new'),
                  onAction: missing ? undefined : () => openNew(courses, teachers, branches),
                }}
              />

              <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? t('admin.groups.edit') : t('admin.groups.new')}>
                {form && (
                  <form onSubmit={submit} className="space-y-4">
                    <Input id="group-name" label={t('field.Name')} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    <FormSelect id="group-course" label={t('col.course')} value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value, levelName: '' })}>
                      {courses.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.levelTag}) — {fmt.currency(c.price)}</option>)}
                    </FormSelect>
                    <FormSelect id="group-teacher" label={t('admin.groups.leadTeacher')} value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                      {teachers.map((tc) => <option key={tc.id} value={tc.id}>{tc.fullName}</option>)}
                    </FormSelect>
                    <p className="-mt-2 text-xs text-slate-500 dark:text-slate-400">{t('admin.groups.teacherHint')}</p>
                    <FormSelect id="group-branch" label={t('col.branch')} required value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                      {!form.branchId && <option value="" disabled>{t('branch.pick')}</option>}
                      {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </FormSelect>
                    <FormSelect id="group-level" label={t('col.level')} value={form.levelName} onChange={(e) => setForm({ ...form, levelName: e.target.value })}>
                      <option value="">{t('admin.groups.sameAsCourse')}</option>
                      {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </FormSelect>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input id="group-capacity" label={t('field.MaxCapacity')} type="number" min={1} max={200} value={form.maxCapacity} onChange={(e) => setForm({ ...form, maxCapacity: Number(e.target.value) })} />
                      <Input id="group-start" label={t('field.StartDate')} type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                    </div>
                    <Checkbox label={t('common.active')} checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
                      <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
                    </div>
                  </form>
                )}
              </Modal>

              <Modal open={Boolean(membersOf)} onClose={() => setMembersOf(null)} title={t('admin.groups.membersOf', { group: membersOf?.name ?? '' })} maxWidth="lg">
                {membersOf && (
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <select
                        value={pick}
                        onChange={(e) => setPick(e.target.value)}
                        aria-label={t('admin.groups.selectStudent')}
                        className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-[#2C3866] dark:bg-[#0F1530]"
                      >
                        <option value="">{t('admin.groups.selectStudent')}</option>
                        {students
                          .filter((s) => s.isActive && !membersOf.members.some((m) => m.studentId === s.id))
                          .map((s) => <option key={s.id} value={s.id}>{s.fullName} — {s.email}</option>)}
                      </select>
                      <Button disabled={!pick} onClick={() => void addMember()}>{t('common.add')}</Button>
                    </div>
                    {membersOf.members.length === 0 && (
                      <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-[#232D52]">{t('empty.groupStudents.title')}</p>
                    )}
                    {membersOf.members.map((m) => (
                      <div key={m.studentId} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-[#232D52]">
                        <button type="button" className="min-w-0 cursor-pointer text-left hover:underline" onClick={() => setProfileId(m.studentId)}>
                          <span className="block truncate font-medium">{m.fullName}</span>
                          <span className="block truncate text-xs text-slate-500">{m.email}</span>
                        </button>
                        <Button size="sm" variant="ghost" leftIcon={<UserMinus className="h-3.5 w-3.5" />} onClick={() => void removeMember(m.studentId)}>{t('common.remove')}</Button>
                      </div>
                    ))}
                  </div>
                )}
              </Modal>
            </>
          );
        }}
      </AsyncView>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={t('admin.groups.deleteTitle')}
        message={t('admin.groups.deleteConfirm', { group: deleting?.name ?? '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
      <StudentProfilePanel studentId={profileId} viewer="Admin" onClose={() => setProfileId(null)} />
    </div>
  );
};
