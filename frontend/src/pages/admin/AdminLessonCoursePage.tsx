import React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { AsyncView } from '../../components/ui/PageParts';
import { CourseEditor } from '../../components/lessons/CourseEditor';
import { IncludedCourses } from '../../components/lessons/IncludedCourses';

/**
 * Admin and SuperAdmin: one course. With courses inside it shows the same cards as the student sees, plus "+";
 * a card opens the lessons of that course, kept in the address as "?open=<course id>".
 */
export const AdminLessonCoursePage: React.FC = () => {
  const { courseId = '' } = useParams();
  const [params] = useSearchParams();
  const openId = params.get('open');
  const { t } = useLanguage();
  // Loaded again after each visit to a course, so the cards show the newest number of lessons.
  const includes = useApi(() => adminApi.courseIncludes(courseId), [courseId, openId]);

  return (
    <AsyncView state={includes}>
      {(items) => {
        const manage = <IncludedCourses key={courseId} courseId={courseId} items={items} onChanged={includes.setData} />;
        if (items.length === 0) {
          return (
            <CourseEditor key={courseId} courseId={courseId} backTo="/admin/lessons" backLabel={t('lessonCourses.back')}>
              {manage}
            </CourseEditor>
          );
        }
        const chosen = items.find((i) => i.course.id === openId);
        if (!chosen && openId !== courseId) return manage;
        return (
          <CourseEditor
            key={openId}
            courseId={chosen?.course.id ?? courseId}
            title={chosen?.title}
            backTo={`/admin/lessons/${courseId}`}
            backLabel={t('courseIncludes.back')}
          />
        );
      }}
    </AsyncView>
  );
};
