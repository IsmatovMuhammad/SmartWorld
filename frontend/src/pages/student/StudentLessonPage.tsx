import React, { useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { LessonCourseCard } from '../../components/lessons/LessonCourseCard';
import { CourseCategoryTabs, useCategoryName } from '../../components/lessons/CourseCategoryTabs';
import { CourseCategoryEmpty } from '../../components/lessons/CourseCategoryEmpty';
import { CourseSearch, CourseSearchResults, useCourseSearch } from '../../components/lessons/CourseSearch';
import { ErrorState } from '../../components/ui/ErrorState';
import { COURSE_CATEGORIES, coursesIn, isCourseCategory } from '../../lib/courseCategories';
import { useSavedState } from '../../lib/savedState';
import type { CourseCategory, LessonCourse } from '../../types';

/**
 * The student's Lessons section in three parts: programming, preparation for the clusters, and languages.
 * Every part shows only the courses added by admins.
 */
export const StudentLessonPage: React.FC = () => {
  const { t } = useLanguage();
  const courses = useApi(() => studentApi.lessonCourses());
  const categoryName = useCategoryName();
  const [chosen, setCategory] = useSavedState<CourseCategory | null>('course_category', () => null, isCourseCategory);
  // Until the student chooses, the first part that has courses is open.
  const category = chosen ?? COURSE_CATEGORIES.find((c) => coursesIn(courses.data ?? [], c).length > 0) ?? 'languages';
  const shown = coursesIn(courses.data ?? [], category);
  const [search, setSearch] = useState('');
  const findCourses = useCourseSearch();
  const query = search.trim();
  const card = (c: LessonCourse) => <LessonCourseCard key={c.id} course={c} showProgress to={`/student/lessons/${c.id}`} />;

  return (
    // "user": people who turned animations off in their system see the page without movement.
    <MotionConfig reducedMotion="user">
      <motion.div className="space-y-10" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
        <header>
          <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">{t('student.lessons.title')}</h1>
          <p className="mt-3 text-base text-slate-500 dark:text-[#9AA3C4]">{t('student.lessons.hubSubtitle')}</p>
        </header>
        <CourseSearch value={search} onChange={setSearch} />
        {query ? (
          courses.data && (
            <CourseSearchResults query={query} courses={findCourses(courses.data, query)}>
              {card}
            </CourseSearchResults>
          )
        ) : (
          <>
            <CourseCategoryTabs value={category} courses={courses.data ?? []} onChange={(c) => setCategory(() => c)} />
            {courses.error && <ErrorState message={courses.error} onRetry={() => void courses.reload()} />}
            {courses.data && (
              <section className="space-y-6">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{categoryName(category)}</h2>
                {shown.length === 0 && <CourseCategoryEmpty category={category} />}
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {shown.map(card)}
                </div>
              </section>
            )}
          </>
        )}
      </motion.div>
    </MotionConfig>
  );
};
