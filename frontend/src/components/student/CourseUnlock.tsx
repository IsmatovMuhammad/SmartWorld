import React, { useState } from 'react';
import { Loader2, Lock, LockOpen, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { studentApi } from '../../lib/api';
import { apiErrorCode, extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { CourseLesson, LessonCourse, LessonCourseDetail } from '../../types';
import { AsyncView } from '../ui/PageParts';

const BUTTON =
  'inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FFC83D] px-6 py-4 text-base font-bold text-slate-900 transition hover:bg-[#FFD666] focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none disabled:opacity-60 sm:w-auto';

/** Shown in place of the lessons until the student opens the course: its price, the balance and the button that pays. */
export const CourseUnlock: React.FC<{
  course: LessonCourse;
  /** Called with the open course after the price was taken from the balance. */
  onOpened: (course: LessonCourseDetail) => void;
  /** The course on screen is out of date: its price has changed. */
  onOutdated: () => void;
  /** The free first lesson, when the course has one. */
  freeLesson?: CourseLesson;
}> = ({ course, onOpened, onOutdated, freeLesson }) => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const balance = useApi(() => studentApi.balance());
  const [paying, setPaying] = useState(false);

  const pay = async () => {
    setPaying(true);
    try {
      onOpened(await studentApi.enrollInCourse(course.id, course.price));
    } catch (err) {
      toast(extractApiError(err), 'error');
      setPaying(false);
      if (apiErrorCode(err) === 'course_price_changed') onOutdated();
      else void balance.reload();
    }
  };

  if (course.lessonCount === 0) {
    return <p className="rounded-[2rem] border border-slate-200 bg-white px-6 py-10 text-center text-lg font-bold text-slate-900 dark:border-[#232D52] dark:bg-[#141C36] dark:text-white">{t('lessonCourses.sectionSoon')}</p>;
  }

  return (
    <section className="flex flex-col items-center gap-4 rounded-[2rem] border border-slate-200 bg-white px-6 py-10 text-center dark:border-[#232D52] dark:bg-[#141C36]">
      <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-3xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-200">
        <Lock className="h-8 w-8" />
      </span>
      <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">{t(!freeLesson ? 'courseUnlock.title' : freeLesson.isCompleted ? 'courseUnlock.liked' : 'courseUnlock.rest')}</h2>
      <p className="max-w-md text-base text-slate-600 dark:text-[#C3CAE6]">{t('courseUnlock.text', { price: fmt.currency(course.price) })}</p>
      <AsyncView state={balance}>
        {({ somoniBalance }) => {
          const missing = course.price - somoniBalance;
          return (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-[#C3CAE6]">
                <Wallet aria-hidden="true" className="h-4 w-4 text-emerald-600" />
                {t('courseUnlock.balance', { amount: fmt.currency(somoniBalance) })}
              </p>
              {missing > 0 ? (
                <>
                  <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">{t('courseUnlock.missing', { amount: fmt.currency(missing) })}</p>
                  <Link to="/student/payments" className={BUTTON}>
                    <Wallet className="h-5 w-5 shrink-0" />
                    {t('topUp.title')}
                  </Link>
                </>
              ) : (
                <button type="button" onClick={() => void pay()} disabled={paying} className={BUTTON}>
                  {paying ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : <LockOpen className="h-5 w-5 shrink-0" />}
                  {t('courseUnlock.open', { price: fmt.currency(course.price) })}
                </button>
              )}
            </>
          );
        }}
      </AsyncView>
    </section>
  );
};
