import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Layers } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { studentApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { mustPay } from '../../lib/coursePrice';
import type { LessonCourse, LessonCourseDetail } from '../../types';
import { CourseThumb } from '../lessons/CourseThumb';
import { colorPanel } from '../lessons/courseCategoryLook';
import { Mascot, usePrefersReducedMotion } from '../Mascot/Mascot';
import { Modal } from '../ui/Modal';

const CONFETTI_COLORS = ['#FFC83D', '#FFFFFF', '#38BDF8', '#F97352', '#34D399'];
const CONFETTI = Array.from({ length: 24 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  delay: (i % 8) * 0.12,
  turn: i % 2 ? 360 : -360,
}));

/** Coloured paper that falls once over the picture; decoration only. */
const Confetti: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0">
    {CONFETTI.map((piece, i) => (
      <motion.span
        key={i}
        className="absolute -top-3 h-3 w-2 rounded-xs"
        style={{ left: piece.left, backgroundColor: piece.color }}
        initial={{ y: 0, rotate: 0, opacity: 1 }}
        animate={{ y: 260, rotate: piece.turn, opacity: [1, 1, 0] }}
        transition={{ duration: 2.2, delay: 0.2 + piece.delay, ease: 'easeIn' }}
      />
    ))}
  </div>
);

interface CourseWelcomeProps {
  course: LessonCourse;
  /** Called with the course after the student has joined it. */
  onEnrolled: (course: LessonCourseDetail) => void;
  /** Left out when the course consists of other courses. */
  sectionCount?: number;
  /** The student has just paid for the course: it is joined already, only the greeting is left. */
  justOpened?: boolean;
}

/** Opening a free course for the first time joins the student to it, and Leo greets them. A course with a price: see CourseUnlock. */
export const CourseWelcome: React.FC<CourseWelcomeProps> = ({ course, onEnrolled, sectionCount, justOpened = false }) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const still = usePrefersReducedMotion();
  const { toast } = useToast();
  // Kept from the first moment: joining makes the course "enrolled" while the greeting is still open.
  const [greeting, setGreeting] = useState(!course.isEnrolled || justOpened);
  const close = () => setGreeting(false);

  useEffect(() => {
    if (course.isEnrolled || mustPay(course)) return;
    studentApi.enrollInCourse(course.id, course.price).then(onEnrolled, (err) => toast(extractApiError(err), 'error'));
    // Once for each opened course, not again when the page passes a new function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  return (
    <Modal open={greeting} onClose={close} title={t('courseWelcome.title', { name: user?.firstName ?? '' })}>
      <div className="relative flex h-52 items-end justify-center overflow-hidden rounded-3xl" style={colorPanel(course.color)}>
        <span aria-hidden="true" className="absolute -top-16 -left-12 h-48 w-48 rounded-full bg-white/15" />
        <Mascot state="wave" size={190} />
        <CourseThumb course={course} className="absolute top-5 right-5 h-16 w-16 rotate-6 rounded-2xl p-2 text-3xl shadow-lg" />
        {!still && <Confetti />}
      </div>

      <div className="mt-6 text-center">
        <p className="text-xl font-extrabold text-balance break-words text-slate-900 sm:text-2xl dark:text-white">{t('courseWelcome.course', { name: course.title })}</p>
        <p className="mt-2 text-base text-slate-600 dark:text-[#C3CAE6]">{t('courseWelcome.text')}</p>
        {course.lessonCount > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-700 dark:text-[#C3CAE6]">
            {sectionCount !== undefined && (
              <span className="flex items-center gap-2">
                <Layers aria-hidden="true" className="h-4 w-4 text-indigo-500 dark:text-[#8B7DFF]" />
                {t('courseWelcome.sections', { n: sectionCount })}
              </span>
            )}
            <span className="flex items-center gap-2">
              <BookOpen aria-hidden="true" className="h-4 w-4 text-indigo-500 dark:text-[#8B7DFF]" />
              {t('lessonCourses.lessonCount', { n: course.lessonCount })}
            </span>
          </div>
        )}
      </div>

      <button
        type="button"
        autoFocus
        onClick={close}
        className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FFC83D] px-5 py-4 text-base font-bold text-slate-900 transition hover:bg-[#FFD666] focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none"
      >
        {t('courseWelcome.start')}
        <ArrowRight className="h-5 w-5 shrink-0" strokeWidth={2.5} />
      </button>
    </Modal>
  );
};
