import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { LessonCourse } from '../../types';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import {
  AddLessonCourseCard,
  LESSON_COURSE_COLORS,
  LessonCourseCard,
  LessonCourseFormModal,
  type LessonCourseForm,
} from '../../components/lessons/LessonCourseParts';
import { COURSE_ICON_PRESETS } from '../../components/lessons/CourseImage';

/** Admin and SuperAdmin: the courses of lessons students see on their Lessons page, plus "+" to add one. */
export const AdminLessonsPage: React.FC = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const state = useApi(() => adminApi.lessonCourses());
  const [form, setForm] = useState<LessonCourseForm | null>(null);
  const [deleting, setDeleting] = useState<LessonCourse | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const payload = { title: form.title, description: form.description || undefined, emoji: form.emoji || undefined, color: form.color };
      let saved = form.id ? await adminApi.updateLessonCourse(form.id, payload) : await adminApi.createLessonCourse(payload);
      // The icon: upload a new picture, or drop the old one when a ready picture was chosen.
      if (form.image instanceof File) saved = await adminApi.uploadCourseImage(saved.id, form.image);
      else if (form.image === 'none' && form.hadImage) saved = await adminApi.removeCourseImage(saved.id);
      const list = state.data ?? [];
      state.setData(list.some((c) => c.id === saved.id) ? list.map((c) => (c.id === saved.id ? saved : c)) : [...list, saved]);
      toast(t('lessonCourses.saved'), 'success');
      setForm(null);
    } catch (err) {
      toast(extractApiError(err), 'error');
      // The course may be saved even if its picture failed: show what the server has.
      void state.reload();
    } finally {
      setSaving(false);
    }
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
      <AsyncView state={state}>
        {(courses) => (
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('lessonCourses.addedCourses')}</h2>
            {courses.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">{t('lessonCourses.empty')}</p>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {courses.map((c) => (
                <LessonCourseCard
                  key={c.id}
                  course={c}
                  onOpen={() => navigate(`/admin/lessons/${c.id}`)}
                  onEdit={() =>
                    setForm({
                      id: c.id,
                      title: c.title,
                      description: c.description ?? '',
                      emoji: c.emoji,
                      color: c.color,
                      image: c.hasImage ? 'existing' : 'none',
                      hadImage: c.hasImage,
                      imageVersion: c.imageVersion,
                    })
                  }
                  onDelete={() => setDeleting(c)}
                />
              ))}
              <AddLessonCourseCard onClick={() => setForm({ title: '', description: '', emoji: COURSE_ICON_PRESETS[0], color: LESSON_COURSE_COLORS[0], image: 'none' })} />
            </div>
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
