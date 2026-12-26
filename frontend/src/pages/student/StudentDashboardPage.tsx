import React, { useState } from 'react';
import { Check, Flame } from 'lucide-react';
import { MotionConfig, motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { myCourses } from '../../lib/myCourses';
import { courseStep } from '../../lib/studyStep';
import { useApi } from '../../lib/useApi';
import { cn, localDate } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import type { ActivityBucket, LessonCourseDetail, StudentProgress } from '../../types';
import { AsyncView } from '../../components/ui/PageParts';
import { ActivityChartCard } from '../../components/student/ActivityChartCard';
import { DashboardHero } from '../../components/student/DashboardHero';
import { JourneyCard } from '../../components/student/JourneyCard';

const card = `rounded-2xl p-6 sm:p-7 ${glassSurface}`;

/** Slides its content up a little when the page opens; a bigger delay starts later. */
const Appear: React.FC<{ delay?: number; className?: string; children: React.ReactNode }> = ({ delay = 0, className, children }) => (
  <motion.div className={className} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut', delay }}>
    {children}
  </motion.div>
);

interface RingCardProps {
  label: string;
  /** Null when there is nothing to count yet. */
  percent: number | null;
  hint: string;
  /** Text color class; the ring is drawn in the same color. */
  color: string;
}

/** A percent shown as a ring that fills up when the page opens. */
const RingCard: React.FC<RingCardProps> = ({ label, percent, hint, color }) => {
  const { t } = useLanguage();
  return (
  <div className={cn(card, 'flex h-full items-center gap-5')}>
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-slate-100 dark:stroke-[#232D52]" />
        {percent !== null && percent > 0 && <motion.circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          stroke="currentColor"
          className={color}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: Math.min(100, percent) / 100 }}
          transition={{ duration: 1.1, ease: 'easeOut', delay: 0.3 }}
        />}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xl font-extrabold text-slate-900 dark:text-white">{percent === null ? t('common.dash') : `${percent}%`}</span>
    </div>
    <div className="min-w-0">
      <p className="font-bold text-slate-900 dark:text-white">{label}</p>
      <p className="mt-1 text-sm text-slate-500 dark:text-[#9AA3C4]">{hint}</p>
    </div>
  </div>
  );
};

/** Days in a row, with the days of this week: a day with a finished lesson is filled. */
const StreakCard: React.FC<{ progress: StudentProgress; week: ActivityBucket[] }> = ({ progress, week }) => {
  const { t, fmt } = useLanguage();
  const today = localDate();
  return (
    <div className={cn(card, 'flex h-full flex-wrap items-center justify-between gap-6')}>
      <div className="flex items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-[#FFC83D]/15 dark:text-[#FFC83D]">
          <Flame className="h-8 w-8" fill="currentColor" />
        </span>
        <div>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-white">{t('common.days', { n: progress.currentStreak })}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#9AA3C4]">{t('student.dashboard.bestStreak', { n: progress.longestStreak })}</p>
        </div>
      </div>
      <ul className="flex w-full justify-between sm:w-auto sm:gap-3">
        {week.map((day) => {
          const active = day.total > 0;
          const isToday = day.key === today;
          return (
            <li key={day.key} className="flex flex-col items-center gap-2">
              <span
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9',
                  active ? 'bg-[#FFC83D] text-slate-900' : 'bg-slate-100 dark:bg-[#232D52]',
                  isToday && 'ring-2 ring-amber-500 ring-offset-2 ring-offset-white dark:ring-[#FFC83D] dark:ring-offset-[#141C36]',
                )}
              >
                {active && <Check className="h-4 w-4" strokeWidth={3.5} />}
              </span>
              <span className={cn('text-xs', isToday ? 'font-bold text-slate-900 dark:text-white' : 'text-slate-500 dark:text-[#9AA3C4]')}>{fmt.weekdayShort(day.key)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const state = useApi(() => studentApi.dashboard());
  const weekState = useApi(() => studentApi.activity('week'));
  const courses = useApi(() => studentApi.lessonCourses());
  const mine = myCourses(courses.data ?? []);
  const joined = [...mine.studying, ...mine.finished].map((m) => m.course);

  /** Another course the student looks at now. The next visit starts with the main course again. */
  const [picked, setPicked] = useState<string | null>(null);
  const ready = Boolean((state.data || state.error) && (courses.data || courses.error));
  // The server names the main course; if it names none, the most studied course takes its place.
  const main = courses.data?.find((c) => c.id === state.data?.mainCourseId) ?? joined[0];
  const mainId = ready ? (main?.id ?? null) : null;
  const selected = picked ?? mainId;
  const loaded = useApi<LessonCourseDetail | null>(
    async () => (selected ? studentApi.lessonCourse(selected) : null),
    [selected],
  );
  // While another course is loading, the old one is still in "data".
  const course = { ...loaded, data: loaded.data?.id === selected ? loaded.data : null };

  const step = course.data && courseStep(course.data);
  const stepLoading = !ready || (selected !== null && !course.data && !course.error);

  return (
    // "user": people who turned animations off in their system see the page without movement.
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 lg:space-y-8">
        <Appear>
          <DashboardHero firstName={user?.firstName ?? ''} step={step} loading={stepLoading} />
        </Appear>

        <AsyncView state={state}>
          {({ progress: p }) => {
            const done = mine.lessonsDone;
            const total = joined.reduce((sum, c) => sum + c.lessonCount, 0);
            return (
            <>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8 2xl:grid-cols-4">
                <Appear delay={0.1} className="md:col-span-2">
                  <StreakCard progress={p} week={weekState.data?.buckets ?? []} />
                </Appear>
                <Appear delay={0.18}>
                  <RingCard
                    label={t('stat.overallProgress')}
                    percent={total > 0 ? Math.round((done / total) * 100) : 0}
                    hint={t('lessonCourses.progress', { done, total })}
                    color="text-indigo-500 dark:text-[#8B7DFF]"
                  />
                </Appear>
                <Appear delay={0.26}>
                  <RingCard
                    label={t('stat.accuracy')}
                    percent={p.totalAnswers > 0 ? p.accuracyPercent : null}
                    hint={p.totalAnswers > 0 ? t('student.dashboard.accuracyHint', { correct: p.correctAnswers, total: p.totalAnswers }) : t('student.dashboard.noAnswers')}
                    color="text-emerald-500 dark:text-[#4FD1A5]"
                  />
                </Appear>
              </div>

              <Appear delay={0.34} className="grid grid-cols-1 items-start gap-6 lg:gap-8 xl:grid-cols-12">
                <ActivityChartCard className="h-full xl:col-span-8" />
                <div className={cn(card, 'h-full xl:col-span-4')}>
                  <JourneyCard courses={courses} selected={selected} course={course} onSelect={setPicked} />
                </div>
              </Appear>
            </>
            );
          }}
        </AsyncView>
      </div>
    </MotionConfig>
  );
};
