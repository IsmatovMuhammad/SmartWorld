import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import type { LessonCourse } from '../../types';

/** Shows a course to students or hides it. `onChanged` gets the new state after the server has saved it. */
export function usePublishCourse(onChanged: (courseId: string, isPublished: boolean) => void) {
  const { t } = useLanguage();
  const { toast } = useToast();
  /** The course that is being saved now. */
  const [savingId, setSavingId] = useState<string | null>(null);

  const toggle = async (course: LessonCourse) => {
    if (savingId) return;
    setSavingId(course.id);
    try {
      const { isPublished } = await adminApi.setCoursePublished(course.id, !course.isPublished);
      onChanged(course.id, isPublished);
      toast(t(isPublished ? 'coursePublish.published' : 'coursePublish.hidden', { name: course.title }), 'success');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSavingId(null);
    }
  };

  return { savingId, toggle };
}
