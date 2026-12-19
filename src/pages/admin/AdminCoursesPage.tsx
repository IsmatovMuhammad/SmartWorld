import React, { useState } from 'react';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { extractApiError } from '../../lib/axios';
import { formatCurrency } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { CEFR_LEVELS, type Course, type Lesson } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, Checkbox, FormSelect, FormTextarea, PageHeader } from '../../components/ui/PageParts';

interface CourseForm { id?: string; title: string; code: string; description: string; levelTag: string; price: number; durationMonths: number; isPublished: boolean }
interface LessonForm { id?: string; title: string; content: string; videoUrl: string; estimatedMinutes: number; isPublished: boolean }

const emptyLesson: LessonForm = { title: '', content: '', videoUrl: '', estimatedMinutes: 15, isPublished: true };

export const AdminCoursesPage: React.FC = () => {
  const { toast } = useToast();
  const state = useApi(() => adminApi.courses());
  const [form, setForm] = useState<CourseForm | null>(null);
  const [deleting, setDeleting] = useState<Course | null>(null);
  const [lessonsOf, setLessonsOf] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [lessonForm, setLessonForm] = useState<LessonForm | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const payload = { ...form, description: form.description || undefined, price: Number(form.price), durationMonths: Number(form.durationMonths) };
      const list = state.data ?? [];
      if (form.id) {
        const c = await adminApi.updateCourse(form.id, payload);
        state.setData(list.map((x) => (x.id === c.id ? c : x)));
      } else {
        state.setData([...list, await adminApi.createCourse(payload)]);
      }
      toast('Course saved', 'success');
      setForm(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openLessons = async (c: Course) => {
    try {
      setLessons(await adminApi.lessons(c.id));
      setLessonsOf(c);
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const refreshCourseCount = (courseId: string, count: number) =>
    state.setData((state.data ?? []).map((c) => (c.id === courseId ? { ...c, lessonsCount: count } : c)));

  const saveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonForm || !lessonsOf) return;
    setSaving(true);
    try {
      const payload = { ...lessonForm, videoUrl: lessonForm.videoUrl || undefined, estimatedMinutes: Number(lessonForm.estimatedMinutes) };
      let next: Lesson[];
      if (lessonForm.id) {
        const l = await adminApi.updateLesson(lessonForm.id, payload);
        next = lessons.map((x) => (x.id === l.id ? l : x));
      } else {
        next = [...lessons, await adminApi.createLesson(lessonsOf.id, payload)];
      }
      setLessons(next);
      refreshCourseCount(lessonsOf.id, next.length);
      toast('Lesson saved', 'success');
      setLessonForm(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteLesson = async (l: Lesson) => {
    try {
      await adminApi.deleteLesson(l.id);
      const next = lessons.filter((x) => x.id !== l.id);
      setLessons(next);
      refreshCourseCount(l.courseId, next.length);
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await adminApi.deleteCourse(deleting.id);
      state.setData((state.data ?? []).filter((c) => c.id !== deleting.id));
      toast('Course deleted', 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const columns: Column<Course>[] = [
    { key: 'title', header: 'Course', render: (c) => <div><p className="font-semibold">{c.title}</p><p className="text-xs text-slate-500">{c.code}</p></div> },
    { key: 'level', header: 'Level', render: (c) => <Badge variant="indigo">{c.levelTag}</Badge> },
    { key: 'price', header: 'Price', render: (c) => formatCurrency(c.price) },
    { key: 'duration', header: 'Duration', render: (c) => `${c.durationMonths} mo` },
    { key: 'counts', header: 'Lessons / Groups', render: (c) => `${c.lessonsCount} / ${c.groupsCount}` },
    { key: 'pub', header: 'Status', render: (c) => <Badge variant={c.isPublished ? 'emerald' : 'amber'}>{c.isPublished ? 'Published' : 'Draft'}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      render: (c) => (
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => void openLessons(c)}><BookOpen className="h-3.5 w-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => setForm({ id: c.id, title: c.title, code: c.code, description: c.description ?? '', levelTag: c.levelTag, price: c.price, durationMonths: c.durationMonths, isPublished: c.isPublished })}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting(c)}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Courses"
        description="Create courses and their lessons."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ title: '', code: '', description: '', levelTag: 'A1', price: 0, durationMonths: 3, isPublished: true })}>
            New course
          </Button>
        }
      />
      <AsyncView state={state}>
        {(list) => <DataTable data={list} columns={columns} keyExtractor={(c) => c.id} emptyTitle="No data yet" emptyDescription="No courses have been created." />}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Edit course' : 'New course'}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <Input label="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Code" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
              <FormSelect label="Level" value={form.levelTag} onChange={(e) => setForm({ ...form, levelTag: e.target.value })}>
                {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </FormSelect>
              <Input label="Price" type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
              <Input label="Duration (months)" type="number" min={1} max={60} value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: Number(e.target.value) })} />
            </div>
            <FormTextarea label="Description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <Checkbox label="Published" checked={form.isPublished} onChange={(v) => setForm({ ...form, isPublished: v })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" isLoading={saving}>Save</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(lessonsOf) && !lessonForm} onClose={() => setLessonsOf(null)} title={`Lessons — ${lessonsOf?.title ?? ''}`} maxWidth="lg">
        <div className="space-y-3">
          <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setLessonForm({ ...emptyLesson })}>Add lesson</Button>
          {lessons.length === 0 && <p className="text-sm text-slate-500">No lessons yet</p>}
          {lessons.map((l) => (
            <div key={l.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
              <span>{l.orderIndex}. {l.title} <span className="text-xs text-slate-500">· {l.estimatedMinutes} min{!l.isPublished && ' · draft'}</span></span>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setLessonForm({ id: l.id, title: l.title, content: l.content, videoUrl: l.videoUrl ?? '', estimatedMinutes: l.estimatedMinutes, isPublished: l.isPublished })}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void deleteLesson(l)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={Boolean(lessonForm)} onClose={() => setLessonForm(null)} title={lessonForm?.id ? 'Edit lesson' : 'New lesson'} maxWidth="lg">
        {lessonForm && (
          <form onSubmit={saveLesson} className="space-y-4">
            <Input label="Title" required value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} />
            <FormTextarea label="Content" required rows={8} value={lessonForm.content} onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Video URL (optional)" value={lessonForm.videoUrl} onChange={(e) => setLessonForm({ ...lessonForm, videoUrl: e.target.value })} />
              <Input label="Estimated minutes" type="number" min={1} max={600} value={lessonForm.estimatedMinutes} onChange={(e) => setLessonForm({ ...lessonForm, estimatedMinutes: Number(e.target.value) })} />
            </div>
            <Checkbox label="Published" checked={lessonForm.isPublished} onChange={(v) => setLessonForm({ ...lessonForm, isPublished: v })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setLessonForm(null)}>Cancel</Button>
              <Button type="submit" isLoading={saving}>Save</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete course"
        message={`Delete course "${deleting?.title ?? ''}" and its lessons?`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
