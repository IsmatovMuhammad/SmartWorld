import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { CourseCategory, LessonCourse } from '../../types';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import {
  DEFAULT_COURSE_PRICE,
  LESSON_COURSE_COLORS,
  LessonCourseFormModal,
  type LessonCourseForm,
} from '../../components/lessons/LessonCourseParts';
import { SortableCards } from '../../components/lessons/SortableCards';
import { SortHint } from '../../components/lessons/SortHint';
import { placeInOrder } from '../../lib/reorder';
import { AddLessonCourseCard, LessonCourseCard } from '../../components/lessons/LessonCourseCard';
import { usePublishCourse } from '../../components/lessons/usePublishCourse';
import { COURSE_ICON_PRESETS } from '../../components/lessons/CourseImage';
import { CourseCategoryTabs, useCategoryName } from '../../components/lessons/CourseCategoryTabs';
import { CourseCategoryEmpty } from '../../components/lessons/CourseCategoryEmpty';
import { CourseSearch, CourseSearchResults, useCourseSearch } from '../../components/lessons/CourseSearch';
import { categoryOf, coursesIn, isCourseCategory } from '../../lib/courseCategories';
import { useSavedState } from '../../lib/savedState';

/** Admin and SuperAdmin: the courses of lessons students see on their Lessons page, plus "+" to add one. */
export const AdminLessonsPage: React.FC = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => adminApi.lessonCourses());
  const categoryName = useCategoryName();
  // Remembered, so "back" from a course returns to the same part.
  const [category, setCategory] = useSavedState<CourseCategory>('course_category', () => 'programming', isCourseCategory);
  const [form, setForm] = useState<LessonCourseForm | null>(null);
  const [deleting, setDeleting] = useState<LessonCourse | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const findCourses = useCourseSearch();
  const query = search.trim();
  const publishing = usePublishCourse((id, isPublished) => state.setData((state.data ?? []).map((c) => (c.id === id ? { ...c, isPublished } : c))));

  const openNewForm = () => setForm({ title: '', description: '', emoji: COURSE_ICON_PRESETS[0], color: LESSON_COURSE_COLORS[0], category, price: DEFAULT_COURSE_PRICE, image: 'none' });

  const openEditForm = (c: LessonCourse) =>
    setForm({
      id: c.id,
      title: c.title,
      description: c.description ?? '',
      emoji: c.emoji,
      color: c.color,
      category: categoryOf(c),
      price: c.price,
      image: c.hasImage ? 'existing' : 'none',
      hadImage: c.hasImage,
      imageVersion: c.imageVersion,
    });

  const submit = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const payload = { title: form.title, description: form.description || undefined, emoji: form.emoji || undefined, color: form.color, category: form.category, price: form.price };
      let saved = form.id ? await adminApi.updateLessonCourse(form.id, payload) : await adminApi.createLessonCourse(payload);
      // The icon: upload a new picture, or drop the old one when a ready picture was chosen.
      if (form.image instanceof File) saved = await adminApi.uploadCourseImage(saved.id, form.image);
      else if (form.image === 'none' && form.hadImage) saved = await adminApi.removeCourseImage(saved.id);
      const list = state.data ?? [];
      state.setData(list.some((c) => c.id === saved.id) ? list.map((c) => (c.id === saved.id ? saved : c)) : [...list, saved]);
      toast(t('lessonCourses.saved'), 'success');
      // The course may have been put into another part: show it there.
      setCategory(() => categoryOf(saved));
      setForm(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
      // The course may be saved even if its picture failed: show what the server has.
      void state.reload();
    } finally {
      setSaving(false);
    }
  };

  /** The cards change places at once; if saving fails they go back. */
  const reorder = (arranged: LessonCourse[]) => {
    const before = state.data ?? [];
    state.setData(placeInOrder(before, arranged));
    setSaving(true);
    adminApi
      .reorderLessonCourses(arranged.map((c) => c.id))
      .catch((err: unknown) => {
        state.setData(before);
        toast(extractApiError(err), 'error');
      })
      .finally(() => setSaving(false));
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await adminApi.deleteLessonCourse(deleting.id);
      state.setData((state.data ?? []).filter((c) => c.id !== deleting.id));
      toast(t('lessonCourses.deleted'), 'success');
      setDeleting(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t('lessonCourses.adminTitle')} description={t('lessonCourses.adminSubtitle')} />
      <CourseSearch value={search} onChange={setSearch} />
      <AsyncView state={state}>
        {(courses) => query ? (
          <CourseSearchResults query={query} courses={findCourses(courses, query)}>
            {(c) => <LessonCourseCard course={c} to={`/admin/lessons/${c.id}`} onEdit={() => openEditForm(c)} onTogglePublished={() => void publishing.toggle(c)} onDelete={() => setDeleting(c)} />}
          </CourseSearchResults>
        ) : (
          <section className="space-y-6">
            <CourseCategoryTabs value={category} courses={courses} onChange={(c) => setCategory(() => c)} />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{categoryName(category)}</h2>
            {coursesIn(courses, category).length > 1 && <SortHint />}
            {coursesIn(courses, category).length === 0 ? (
              <CourseCategoryEmpty category={category} onAdd={openNewForm} />
            ) : (
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                <SortableCards items={coursesIn(courses, category)} onReorder={reorder} disabled={saving}>
                  {(c, _, moves) => (
                    <LessonCourseCard
                      course={c}
                      to={`/admin/lessons/${c.id}`}
                      onEdit={() => openEditForm(c)}
                      onTogglePublished={() => void publishing.toggle(c)}
                      onDelete={() => setDeleting(c)}
                      {...moves}
                    />
                  )}
                </SortableCards>
                <AddLessonCourseCard onClick={openNewForm} />
              </div>
            )}
          </section>
        )}
      </AsyncView>

      <LessonCourseFormModal form={form} saving={saving} onChange={setForm} onSubmit={() => void submit()} onClose={() => setForm(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title={t('lessonCourses.deleteTitle')}
        message={t('lessonCourses.deleteMessage', { name: deleting?.title ?? '' })}
        confirmLabel={t('common.delete')}
        isLoading={saving}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
};
