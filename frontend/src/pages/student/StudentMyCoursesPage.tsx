import React from 'react';
import { ArrowRight, BookOpen, Check, GraduationCap, Trophy } from 'lucide-react';
import { MotionConfig, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { LessonCourseCard } from '../../components/lessons/LessonCourseCard';
import { AsyncView } from '../../components/ui/PageParts';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import { myCourses, type MyCourse } from '../../lib/myCourses';
import { useApi } from '../../lib/useApi';

interface StatProps {
  icon: React.ReactNode;
  /** Background and text color of the icon. */
  color: string;
  value: number;
  label: string;
}

const Stat: React.FC<StatProps> = ({ icon, color, value, label }) => (
  <div className={cn('flex flex-col items-center gap-2 rounded-3xl p-4 text-center sm:flex-row sm:gap-4 sm:p-6 sm:text-left', glassSurface)}>
    <span aria-hidden="true" className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-14 sm:w-14', color)}>
      {icon}
    </span>
    <div className="min-w-0">
      <p className="text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">{value}</p>
      <p className="text-xs text-slate-500 sm:text-sm dark:text-[#9AA3C4]">{label}</p>
    </div>
  </div>
);

/** One group of cards; an empty group is not shown. */
const CourseGroup: React.FC<{ title: string; items: MyCourse[] }> = ({ title, items }) =>
  items.length === 0 ? null : (
    <section className="space-y-6">
      <h2 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h2>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {items.map(({ course, to }) => (
          <LessonCourseCard key={course.id} course={course} to={to} showProgress />
        ))}
      </div>
    </section>
  );

/** For a student who has not joined any course: the way to the Lessons page. */
const NoCourses: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className={cn('flex flex-col items-center gap-5 rounded-[2rem] px-6 py-16 text-center', glassSurface)}>
      <span aria-hidden="true" className="flex h-20 w-20 -rotate-6 items-center justify-center rounded-3xl bg-indigo-600 text-white shadow-lg dark:bg-[#7C6CFF]">
        <GraduationCap className="h-10 w-10" />
      </span>
      <p className="max-w-sm text-lg font-bold text-slate-900 dark:text-white">{t('myCourses.empty')}</p>
      <Link
        to="/student/lessons"
        className="inline-flex items-center gap-2 rounded-2xl bg-[#FFC83D] px-6 py-3.5 font-bold text-slate-900 transition hover:bg-[#FFD666] focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none"
      >
        {t('myCourses.choose')}
        <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
      </Link>
    </div>
  );
};

/** "My courses": what the student is studying now and what they have finished. */
export const StudentMyCoursesPage: React.FC = () => {
  const { t } = useLanguage();
  const state = useApi(() => studentApi.lessonCourses());

  return (
    // "user": people who turned animations off in their system see the page without movement.
    <MotionConfig reducedMotion="user">
      <motion.div className="space-y-10 pb-10" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
        <header>
          <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">{t('nav.myCourses')}</h1>
          <p className="mt-3 text-base text-slate-500 dark:text-[#9AA3C4]">{t('myCourses.subtitle')}</p>
        </header>
        <AsyncView state={state}>
          {(courses) => {
            const { studying, finished, lessonsDone } = myCourses(courses);
            if (studying.length + finished.length === 0) return <NoCourses />;
            return (
              <div className="space-y-10">
                <div className="grid grid-cols-3 gap-3 sm:gap-6">
                  <Stat icon={<BookOpen className="h-6 w-6" />} color="bg-indigo-100 text-indigo-600 dark:bg-[#7C6CFF]/20 dark:text-[#B4AAFF]" value={studying.length} label={t('myCourses.studyingCount')} />
                  <Stat icon={<Trophy className="h-6 w-6" />} color="bg-amber-100 text-amber-600 dark:bg-[#FFC83D]/15 dark:text-[#FFC83D]" value={finished.length} label={t('myCourses.finishedCount')} />
                  <Stat icon={<Check className="h-6 w-6" strokeWidth={3} />} color="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" value={lessonsDone} label={t('myCourses.lessonsDone')} />
                </div>
                <CourseGroup title={t('myCourses.studying')} items={studying} />
                <CourseGroup title={t('myCourses.finished')} items={finished} />
              </div>
            );
          }}
        </AsyncView>
      </motion.div>
    </MotionConfig>
  );
};
