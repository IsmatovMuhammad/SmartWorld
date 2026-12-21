import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { PageHeader } from '../../components/ui/PageParts';
import { LearningHubCards } from '../../components/student/LearningHubCards';
import { LessonCourseCard } from '../../components/lessons/LessonCourseParts';

/** The student's Lessons section: the English course (Leo, lesson path, words) and courses added by admins. */
export const StudentLessonPage: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const courses = useApi(() => studentApi.lessonCourses());

  return (
    <div className="space-y-6">
      <PageHeader title={t('student.lessons.title')} description={t('student.lessons.hubSubtitle')} />
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('lessonCourses.englishCourse')}</h2>
        <LearningHubCards />
      </section>
      {courses.data && courses.data.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('lessonCourses.addedCourses')}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {courses.data.map((c) => (
              <LessonCourseCard key={c.id} course={c} showProgress onOpen={() => navigate(`/student/lessons/${c.id}`)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
