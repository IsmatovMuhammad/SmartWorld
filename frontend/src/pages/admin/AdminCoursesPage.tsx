import React, { useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Check, Layers, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { DEFAULT_COURSE_COLOR } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { CEFR_LEVELS, type Course, type CourseLevelItem, type Lesson } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AsyncView, Checkbox, CourseBadge, FormSelect, FormTextarea, PageHeader } from '../../components/ui/PageParts';

interface CourseForm { id?: string; title: string; code: string; description: string; levelTag: string; price: number; durationMonths: number; isPublished: boolean; color: string }
interface LessonForm { id?: string; title: string; content: string; videoUrl: string; estimatedMinutes: number; isPublished: boolean }

const emptyLesson: LessonForm = { title: '', content: '', videoUrl: '', estimatedMinutes: 15, isPublished: true };
const COLOR_PRESETS = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#8B5CF6', '#14B8A6', '#64748B'];

/** Display name of a level: the admin's title, or the translated default "Level N". */
function useLevelName() {
  const { t } = useLanguage();
  return (l: CourseLevelItem) => (l.title && l.title.trim() ? l.title : t('levels.default', { n: l.orderIndex }));
}

export const AdminCoursesPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => adminApi.courses());
  const [form, setForm] = useState<CourseForm | null>(null);
  const [deleting, setDeleting] = useState<Course | null>(null);
  const [lessonsOf, setLessonsOf] = useState<Course | null>(null);
  const [levelsOf, setLevelsOf] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [lessonForm, setLessonForm] = useState<LessonForm | null>(null);
  const [saving, setSaving] = useState(false);

  const replaceCourse = (c: Course) => state.setData((state.data ?? []).map((x) => (x.id === c.id ? c : x)));
  const newCourse = () => setForm({ title: '', code: '', description: '', levelTag: 'A1', price: 0, durationMonths: 3, isPublished: true, color: DEFAULT_COURSE_COLOR });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const payload = { ...form, description: form.description || undefined, price: Number(form.price), durationMonths: Number(form.durationMonths) };
      if (form.id) replaceCourse(await adminApi.updateCourse(form.id, payload));
      else state.setData([...(state.data ?? []), await adminApi.createCourse(payload)]);
      toast(t('admin.courses.saved'), 'success');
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

  const refreshLessonCount = (courseId: string, count: number) =>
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
      refreshLessonCount(lessonsOf.id, next.length);
      toast(t('admin.courses.lessonSaved'), 'success');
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
      refreshLessonCount(l.courseId, next.length);
    } catch (err) {
      toast(extractApiError(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await adminApi.deleteCourse(deleting.id);
      state.setData((state.data ?? []).filter((c) => c.id !== deleting.id));
      toast(t('admin.courses.deleted'), 'info');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setDeleting(null);
    }
  };

  const columns: Column<Course>[] = [
    {
      key: 'title',
      header: t('col.course'),
      render: (c) => (
        <div className="flex items-center gap-3">
          <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
          <div className="min-w-0"><p className="font-semibold">{c.title}</p><p className="text-xs text-slate-500">{c.code}</p></div>
        </div>
      ),
    },
    { key: 'level', header: t('col.level'), render: (c) => <CourseBadge color={c.color}>{c.levelTag}</CourseBadge> },
    { key: 'levels', header: t('col.levels'), render: (c) => fmt.number(c.levels.length) },
    { key: 'price', header: t('col.price'), render: (c) => fmt.currency(c.price) },
    { key: 'duration', header: t('col.duration'), render: (c) => t('admin.courses.months', { n: c.durationMonths }) },
    { key: 'counts', header: t('col.lessonsGroups'), render: (c) => `${c.lessonsCount} / ${c.groupsCount}` },
    { key: 'pub', header: t('col.status'), render: (c) => <Badge variant={c.isPublished ? 'emerald' : 'amber'}>{c.isPublished ? t('common.published') : t('common.draft')}</Badge> },
    {
      key: 'actions',
      header: t('col.actions'),
      render: (c) => (
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" aria-label={t('admin.courses.levels')} title={t('admin.courses.levels')} onClick={() => setLevelsOf(c)}><Layers className="h-3.5 w-3.5" /></Button>
          <Button size="sm" variant="ghost" aria-label={t('admin.courses.lessons')} title={t('admin.courses.lessons')} onClick={() => void openLessons(c)}><BookOpen className="h-3.5 w-3.5" /></Button>
          <Button size="sm" variant="ghost" aria-label={t('common.edit')} title={t('common.edit')}
            onClick={() => setForm({ id: c.id, title: c.title, code: c.code, description: c.description ?? '', levelTag: c.levelTag, price: c.price, durationMonths: c.durationMonths, isPublished: c.isPublished, color: c.color })}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setDeleting(c)}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.courses.title')}
        description={t('admin.courses.subtitle')}
        actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={newCourse}>{t('admin.courses.new')}</Button>}
      />
      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(c) => c.id}
            searchPlaceholder={t('admin.courses.search')}
            searchFilter={(c, q) => c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)}
            empty={{ icon: <BookOpen className="h-6 w-6" />, title: t('empty.courses.admin.title'), description: t('empty.courses.admin.desc'), actionLabel: t('admin.courses.new'), onAction: newCourse }}
          />
        )}
      </AsyncView>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? t('admin.courses.edit') : t('admin.courses.new')}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <Input id="course-title" label={t('field.Title')} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="course-code" label={t('field.Code')} required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
              <FormSelect id="course-level" label={t('col.level')} value={form.levelTag} onChange={(e) => setForm({ ...form, levelTag: e.target.value })}>
                {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </FormSelect>
              <Input id="course-price" label={t('field.Price')} type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
              <Input id="course-duration" label={t('field.DurationMonths')} type="number" min={1} max={60} value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: Number(e.target.value) })} />
            </div>
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">{t('field.Color')}</legend>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    aria-pressed={form.color.toUpperCase() === c}
                    onClick={() => setForm({ ...form, color: c })}
                    className={`h-7 w-7 cursor-pointer rounded-full border-2 ${form.color.toUpperCase() === c ? 'border-slate-900 dark:border-white' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value.toUpperCase() })} className="h-7 w-10 cursor-pointer rounded border border-slate-200 bg-transparent dark:border-slate-700" />
                  {t('admin.courses.customColor')}
                </label>
              </div>
              <div className="pt-1"><CourseBadge color={form.color}>{form.title || t('admin.courses.colorPreview')}</CourseBadge></div>
            </fieldset>
            <FormTextarea id="course-desc" label={t('form.descriptionOptional')} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <Checkbox label={t('common.published')} checked={form.isPublished} onChange={(v) => setForm({ ...form, isPublished: v })} />
            {!form.id && <p className="text-xs text-slate-500 dark:text-slate-400">{t('admin.courses.defaultLevelsHint')}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      {levelsOf && (
        <LevelsModal
          course={(state.data ?? []).find((c) => c.id === levelsOf.id) ?? levelsOf}
          onClose={() => setLevelsOf(null)}
          onChange={replaceCourse}
        />
      )}

      <Modal open={Boolean(lessonsOf) && !lessonForm} onClose={() => setLessonsOf(null)} title={t('admin.courses.lessonsOf', { course: lessonsOf?.title ?? '' })} maxWidth="lg">
        <div className="space-y-3">
          <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setLessonForm({ ...emptyLesson })}>{t('admin.courses.addLesson')}</Button>
          {lessons.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-slate-800">{t('empty.lessons.admin')}</p>}
          {lessons.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
              <span className="min-w-0 truncate">
                {l.orderIndex}. {l.title}{' '}
                <span className="text-xs text-slate-500">· {t('common.minutes', { n: l.estimatedMinutes })}{!l.isPublished && ` · ${t('common.draft')}`}</span>
              </span>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="ghost" aria-label={t('common.edit')} title={t('common.edit')}
                  onClick={() => setLessonForm({ id: l.id, title: l.title, content: l.content, videoUrl: l.videoUrl ?? '', estimatedMinutes: l.estimatedMinutes, isPublished: l.isPublished })}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={t('common.delete')} title={t('common.delete')} onClick={() => void deleteLesson(l)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={Boolean(lessonForm)} onClose={() => setLessonForm(null)} title={lessonForm?.id ? t('admin.courses.editLesson') : t('admin.courses.addLesson')} maxWidth="lg">
        {lessonForm && (
          <form onSubmit={saveLesson} className="space-y-4">
            <Input id="lesson-title" label={t('field.Title')} required value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} />
            <FormTextarea id="lesson-content" label={t('field.Content')} required rows={8} value={lessonForm.content} onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="lesson-video" label={t('form.videoOptional')} value={lessonForm.videoUrl} onChange={(e) => setLessonForm({ ...lessonForm, videoUrl: e.target.value })} />
              <Input id="lesson-minutes" label={t('field.EstimatedMinutes')} type="number" min={1} max={600} value={lessonForm.estimatedMinutes} onChange={(e) => setLessonForm({ ...lessonForm, estimatedMinutes: Number(e.target.value) })} />
            </div>
            <Checkbox label={t('common.published')} checked={lessonForm.isPublished} onChange={(v) => setLessonForm({ ...lessonForm, isPublished: v })} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setLessonForm(null)}>{t('common.cancel')}</Button>
              <Button type="submit" isLoading={saving}>{t('common.save')}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={t('admin.courses.deleteTitle')}
        message={t('admin.courses.deleteConfirm', { course: deleting?.title ?? '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};

/** Add, rename, reorder and remove the levels of one course. */
const LevelsModal: React.FC<{ course: Course; onClose: () => void; onChange: (c: Course) => void }> = ({ course, onClose, onChange }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const levelName = useLevelName();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<CourseLevelItem | null>(null);
  const levels = course.levels;

  const run = async (action: () => Promise<Course>, successKey?: 'admin.levels.saved') => {
    setBusy(true);
    try {
      onChange(await action());
      if (successKey) toast(t(successKey), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const move = (index: number, delta: number) => {
    const ids = levels.map((l) => l.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void run(() => adminApi.reorderLevels(course.id, ids));
  };

  return (
    <Modal open onClose={onClose} title={t('admin.levels.title', { course: course.title })} maxWidth="lg">
      <div className="space-y-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('admin.levels.hint')}</p>
        {levels.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-slate-800">{t('empty.levels')}</p>}
        <ol className="space-y-1.5">
          {levels.map((l, i) => (
            <li key={l.id} className="flex items-center gap-2 rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: course.color }}>{l.orderIndex}</span>
              {editingId === l.id ? (
                <form
                  className="flex min-w-0 flex-1 items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setEditingId(null);
                    void run(() => adminApi.updateLevel(l.id, draft.trim() || undefined), 'admin.levels.saved');
                  }}
                >
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={t('levels.default', { n: l.orderIndex })}
                    aria-label={t('admin.levels.rename')}
                    className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                  <Button size="sm" type="submit" aria-label={t('common.save')} title={t('common.save')}><Check className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" type="button" variant="ghost" aria-label={t('common.cancel')} title={t('common.cancel')} onClick={() => setEditingId(null)}><X className="h-3.5 w-3.5" /></Button>
                </form>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate font-medium">{levelName(l)}</span>
                  <Button size="sm" variant="ghost" disabled={busy || i === 0} aria-label={t('common.moveUp')} title={t('common.moveUp')} onClick={() => move(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" disabled={busy || i === levels.length - 1} aria-label={t('common.moveDown')} title={t('common.moveDown')} onClick={() => move(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" disabled={busy} aria-label={t('admin.levels.rename')} title={t('admin.levels.rename')} onClick={() => { setEditingId(l.id); setDraft(l.title ?? ''); }}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" disabled={busy} aria-label={t('common.delete')} title={t('common.delete')} onClick={() => setRemoving(l)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </>
              )}
            </li>
          ))}
        </ol>
        <div className="flex justify-between gap-2 pt-1">
          <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} disabled={busy} onClick={() => void run(() => adminApi.addLevel(course.id), 'admin.levels.saved')}>
            {t('admin.levels.add')}
          </Button>
          <Button size="sm" variant="outline" onClick={onClose}>{t('common.close')}</Button>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(removing)}
        title={t('admin.levels.deleteTitle')}
        message={t('admin.levels.deleteConfirm', { level: removing ? levelName(removing) : '' })}
        confirmLabel={t('common.delete')}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const target = removing;
          setRemoving(null);
          if (target) void run(() => adminApi.deleteLevel(target.id), 'admin.levels.saved');
        }}
      />
    </Modal>
  );
};
