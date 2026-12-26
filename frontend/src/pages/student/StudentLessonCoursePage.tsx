import React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { AsyncView } from '../../components/ui/PageParts';
import { CourseChoice } from '../../components/student/CourseChoice';
import { CourseStudy } from '../../components/student/CourseStudy';

/**
 * A course added by an admin. With courses inside (".NET" with "SQL" and "C#") the student first chooses one of
 * them or the course's own lessons; the choice is kept in the address as "?open=<course id>".
 */
export const StudentLessonCoursePage: React.FC = () => {
  const { courseId = '' } = useParams();
  const [params] = useSearchParams();
  const openId = params.get('open');
  const { t } = useLanguage();
  // Loaded again after each choice, so the cards show the newest progress.
  const includes = useApi(() => studentApi.courseIncludes(courseId), [courseId, openId]);

  return (
    <AsyncView state={includes}>
      {(items) => {
        if (items.length === 0) {
          return <CourseStudy key={courseId} courseId={courseId} backTo="/student/lessons" backLabel={t('lessonCourses.back')} />;
        }
        const chosen = items.find((i) => i.course.id === openId);
        if (!chosen && openId !== courseId) return <CourseChoice courseId={courseId} items={items} onChanged={includes.reload} />;
        return (
          <CourseStudy
            key={openId}
            courseId={chosen?.course.id ?? courseId}
            title={chosen?.title}
            backTo={`/student/lessons/${courseId}`}
            backLabel={t('courseIncludes.back')}
          />
        );
      }}
    </AsyncView>
  );
};
