import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLanguage } from '../../context/LanguageContext';
import type { StudyStep } from '../../lib/studyStep';
import { CourseThumb } from '../lessons/CourseThumb';
import { Mascot } from '../Mascot/Mascot';

interface DashboardHeroProps {
  firstName: string;
  /** The next lesson of the student's course. Null while it is loading or when there is no course. */
  step: StudyStep | null;
  loading: boolean;
}

/** The top of the student's home page: greeting, the next lesson as one big button, and the mascot. */
export const DashboardHero: React.FC<DashboardHeroProps> = ({ firstName, step, loading }) => {
  const { t } = useLanguage();
  const percent = step?.total ? (step.done / step.total) * 100 : 0;
  // Without a course the same button leads to the Lessons page, to choose one.
  const caption = step?.title ? `${step.course.title} · ${t('student.dashboard.nextLevel')}` : t(step ? 'student.dashboard.learningPath' : 'nav.lessons');
  const title = step ? (step.title ?? step.course.title) : t('myCourses.choose');

  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-[#3A2BB8] text-white shadow-xl shadow-indigo-900/20 dark:bg-[#2B2180] dark:shadow-black/30">
      {/* Soft light behind the text and the mascot; decoration only. */}
      <div aria-hidden="true" className="absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-[#7C6CFF]/50 blur-3xl" />
      <div aria-hidden="true" className="absolute -right-16 -bottom-32 h-96 w-96 rounded-full bg-[#38BDF8]/35 blur-3xl" />

      <div className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="p-6 sm:p-10 lg:py-12 lg:pl-12">
          <h1 className="pr-24 text-3xl leading-tight font-extrabold break-words sm:pr-44 sm:text-5xl lg:pr-0">{t('student.dashboard.hello', { name: firstName })}</h1>
          <p className="mt-3 pr-24 text-base text-indigo-100 sm:pr-44 lg:pr-0">{t('student.dashboard.subtitle')}</p>

          {step || !loading ? (
            <Link
              to={step?.to ?? '/student/lessons'}
              className="group mt-8 flex max-w-lg items-center gap-4 rounded-3xl bg-white p-3 pr-4 text-slate-900 shadow-lg shadow-indigo-950/25 transition duration-200 hover:-translate-y-1 hover:shadow-2xl focus-visible:ring-4 focus-visible:ring-white/50 focus-visible:outline-none"
            >
              {step ? (
                <CourseThumb course={step.course} className="h-16 w-16 rounded-2xl bg-indigo-50 p-1.5 text-3xl" />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-3xl">🎓</span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-slate-500">{caption}</span>
                <span className="mt-0.5 block text-lg font-bold break-words">{title}</span>
              </span>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFC83D] text-slate-900 transition-transform duration-200 group-hover:translate-x-1">
                <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
              </span>
            </Link>
          ) : (
            // Keeps the place, so the page does not jump when the lesson arrives.
            <div aria-hidden="true" className="mt-8 h-22 max-w-lg animate-pulse rounded-3xl bg-white/15" />
          )}

          {step && (
            <div className="mt-8 flex max-w-lg flex-wrap items-center gap-x-4 gap-y-2">
              <div className="h-2.5 min-w-40 flex-1 overflow-hidden rounded-full bg-white/20">
                <motion.div
                  className="h-full rounded-full bg-[#FFC83D]"
                  initial={{ width: 0 }}
                  animate={{ width: `${percent}%` }}
                  transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
                />
              </div>
              <span className="text-sm font-semibold">{t('lessonCourses.progress', { done: step.done, total: step.total })}</span>
            </div>
          )}
        </div>

        {/* Small in the corner on a phone and a tablet, big at the bottom edge on a computer. */}
        <div className="absolute top-5 right-3 sm:right-8 lg:static lg:self-end lg:pr-8 xl:pr-20">
          <Mascot state="wave" size="clamp(110px, 22vw, 330px)" />
        </div>
      </div>
    </section>
  );
};
