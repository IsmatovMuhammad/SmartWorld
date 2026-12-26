import React from 'react';
import { ArrowRight, Check, Hourglass, Lock, Paperclip, SquareTerminal, Volume2 } from 'lucide-react';
import { MotionConfig, motion } from 'framer-motion';
import { useLanguage } from '../../context/LanguageContext';
import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import type { CourseCategory, CourseLesson } from '../../types';
import { givesStars } from '../lessons/practiceWindowFor';
import { StarRow } from '../study/StarRow';
import { LeoCard } from './LeoCard';

type LessonState = 'done' | 'current' | 'open' | 'locked';

/** The color of the circle that shows the state of a lesson. */
const DOT: Record<LessonState, string> = {
  done: 'bg-emerald-500 text-white',
  current: 'bg-[#FFC83D] text-slate-900 ring-4 ring-[#FFC83D]/30',
  open: 'bg-indigo-600 text-white dark:bg-[#7C6CFF]',
  locked: 'bg-slate-200 text-slate-500 dark:bg-[#232D52] dark:text-[#9AA3C4]',
};

const TAG = 'inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold';

/** What the student finds inside the lesson; nothing for a lesson with text only. */
const LessonTags: React.FC<{ lesson: CourseLesson; showStars: boolean }> = ({ lesson, showStars }) => {
  const { t } = useLanguage();
  return (
    <>
      {showStars && (
        <span className={TAG}>
          <StarRow stars={lesson.stars} />
        </span>
      )}
      {lesson.files.length > 0 && (
        <span className={TAG}>
          <Paperclip aria-hidden="true" className="h-4 w-4" />
          {t('lessonCourses.fileCount', { n: lesson.files.length })}
        </span>
      )}
      {lesson.narration && (
        <span className={TAG}>
          <Volume2 aria-hidden="true" className="h-4 w-4" />
          {t('lessonCourses.withVoice')}
        </span>
      )}
      {lesson.exercises.length > 0 && (
        <span className={TAG}>
          <SquareTerminal aria-hidden="true" className="h-4 w-4" />
          {t('practice.count', { n: lesson.exercises.length })}
        </span>
      )}
    </>
  );
};

interface LessonProps {
  lesson: CourseLesson;
  /** "Lesson 2 of 5". */
  caption: string;
  /** The lesson is finished and its practice gives stars. */
  showStars: boolean;
  onRead: () => void;
}

/** A finished, open or closed lesson: a quiet card. A closed one cannot be pressed and says why. */
const SmallLesson: React.FC<LessonProps & { state: LessonState }> = ({ lesson, caption, showStars, onRead, state }) => {
  const { t } = useLanguage();
  const locked = state === 'locked';
  return (
    <button
      type="button"
      onClick={onRead}
      disabled={locked}
      className={cn(
        'group flex w-full items-center gap-4 rounded-3xl p-4 text-left transition duration-200 focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none sm:p-5 sm:px-6',
        glassSurface,
        locked ? 'cursor-not-allowed' : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg',
      )}
    >
      <span aria-hidden="true" className={cn('text-3xl', locked && 'opacity-40 grayscale')}>
        {lesson.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-slate-500 dark:text-[#9AA3C4]">{caption}</span>
        <span className={cn('block truncate text-lg font-bold', locked ? 'text-slate-500 dark:text-[#9AA3C4]' : 'text-slate-900 dark:text-white')}>{lesson.title}</span>
        {showStars && (
          <span className="mt-1 block">
            <StarRow stars={lesson.stars} />
          </span>
        )}
        {locked && <span className="block text-sm text-slate-500 dark:text-[#9AA3C4]">{t('lessonCourses.lockedShort')}</span>}
      </span>
      {state === 'done' && (
        <span className="hidden shrink-0 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700 sm:block dark:bg-emerald-500/15 dark:text-emerald-300">
          {t('lessonCourses.done')}
        </span>
      )}
      {/* A phone has no line with circles on the left, so the state is shown here. */}
      {(locked || state === 'done') && (
        <span aria-hidden="true" className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full sm:hidden', DOT[state])}>
          {locked ? <Lock className="h-4 w-4" /> : <Check className="h-5 w-5" strokeWidth={3} />}
        </span>
      )}
      {!locked && <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 group-hover:translate-x-1" />}
    </button>
  );
};

/** The lessons of one section, from top to bottom on one line. One press opens a lesson. */
export const CourseLessonList: React.FC<{
  lessons: CourseLesson[];
  category: CourseCategory;
  onRead: (lesson: CourseLesson) => void;
  /** Shown on every card instead of "Lesson 2 of 5". */
  caption?: string;
}> = ({ lessons, category, onRead, caption }) => {
  const { t } = useLanguage();
  // The first lesson that is open and not finished yet.
  const currentId = lessons.find((l) => !l.isCompleted && !l.isLocked)?.id;
  // The lesson on the big card: the current one, or the last one when the whole section is finished.
  const bigId = currentId ?? (lessons.every((l) => l.isCompleted) ? lessons[lessons.length - 1]?.id : undefined);
  const stateOf = (l: CourseLesson): LessonState => {
    if (l.isCompleted) return 'done';
    if (l.isLocked) return 'locked';
    return l.id === currentId ? 'current' : 'open';
  };

  if (lessons.length === 0) {
    return (
      <div className={cn('flex flex-col items-center gap-4 rounded-[2rem] px-6 py-14 text-center', glassSurface)}>
        <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-indigo-50 text-indigo-600 dark:bg-[#7C6CFF]/20 dark:text-[#B4AAFF]">
          <Hourglass aria-hidden="true" className="h-7 w-7" />
        </span>
        <p className="text-lg font-bold text-slate-900 dark:text-white">{t('lessonCourses.sectionSoon')}</p>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <ol>
        {lessons.map((lesson, i) => {
          const state = stateOf(lesson);
          const props: LessonProps = {
            lesson,
            caption: caption ?? t('lessonCourses.lessonOf', { n: i + 1, total: lessons.length }),
            showStars: lesson.isCompleted && givesStars(lesson.exercises, category),
            onRead: () => onRead(lesson),
          };
          return (
            <motion.li
              key={lesson.id}
              className="relative flex items-center pb-4 last:pb-0 sm:gap-6 sm:pb-5"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: 'easeOut', delay: Math.min(i, 8) * 0.06 }}
            >
              {/* The line from the middle of this row to the middle of the next one is drawn in two halves. */}
              {i > 0 && <span aria-hidden="true" className={cn('absolute top-0 bottom-1/2 left-6 hidden w-1 -translate-x-1/2 sm:block', lessons[i - 1].isCompleted ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-[#232D52]')} />}
              {i < lessons.length - 1 && <span aria-hidden="true" className={cn('absolute top-1/2 bottom-0 left-6 hidden w-1 -translate-x-1/2 sm:block', state === 'done' ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-[#232D52]')} />}
              {/* One lesson alone needs no line and no number. */}
              <span aria-hidden="true" className={cn('relative hidden h-12 w-12 shrink-0 items-center justify-center rounded-full font-bold', lessons.length > 1 && 'sm:flex', DOT[state])}>
                {state === 'done' ? <Check className="h-5 w-5" strokeWidth={3} /> : state === 'locked' ? <Lock className="h-4 w-4" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                {lesson.id === bigId ? (
                  <LeoCard
                    caption={state === 'done' ? `${props.caption} · ${t('lessonCourses.done')}` : props.caption}
                    emoji={lesson.emoji}
                    title={lesson.title}
                    tags={props.showStars || lesson.files.length > 0 || lesson.narration || lesson.exercises.length > 0 ? <LessonTags lesson={lesson} showStars={props.showStars} /> : undefined}
                    action={t('lessonCourses.read')}
                    onClick={props.onRead}
                  />
                ) : (
                  <SmallLesson {...props} state={state} />
                )}
              </div>
            </motion.li>
          );
        })}
      </ol>
    </MotionConfig>
  );
};
