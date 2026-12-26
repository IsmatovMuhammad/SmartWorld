import React from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Eye, EyeOff, GraduationCap, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { mustPay } from '../../lib/coursePrice';
import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import type { LessonCourse } from '../../types';
import { CourseThumb } from './CourseThumb';
import type { CardMoves } from './SortableCards';
import { colorPanel } from './courseCategoryLook';

const ADMIN_BUTTON =
  'flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-white text-slate-600 shadow-md transition focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none';

interface LessonCourseCardProps extends CardMoves {
  course: LessonCourse;
  /** The page of the course. */
  to: string;
  /** Called when the card is pressed; preventDefault() stops the page from opening. */
  onOpen?: (event: React.MouseEvent) => void;
  onEdit?: () => void;
  /** For admins: shows the course to students or hides it. */
  onTogglePublished?: () => void;
  onDelete?: () => void;
  /** Inside another course: takes this one out of it. The course itself stays. */
  onTakeOut?: () => void;
  /** Inside another course: its number in the order of study. */
  step?: number;
  /** For students: how many lessons are finished. Admins see only the number of lessons. */
  showProgress?: boolean;
}

/** A course on the Lessons page: a panel in the course's color with its picture, and the progress below. */
export const LessonCourseCard: React.FC<LessonCourseCardProps> = ({ course, to, onOpen, onEdit, onTogglePublished, onDelete, onTakeOut, onMoveBack, onMoveForward, step, showProgress }) => {
  const { t, fmt } = useLanguage();
  const { completedLessons: done, lessonCount: total } = course;
  const percent = total ? (done / total) * 100 : 0;
  const finished = showProgress && total > 0 && done === total;
  /** A student who has not joined yet sees an invitation instead of the progress. */
  const inviting = showProgress && !course.isEnrolled;
  const closed = showProgress && mustPay(course);
  /** Nothing to pay for yet: the card only leads to the course. */
  const empty = closed && total === 0;
  /** The same rule as on the server: a course with one lesson has no free one. */
  const hasFreeLesson = closed && total > 1;

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-3xl transition duration-200 focus-within:ring-4 focus-within:ring-indigo-500/40 hover:-translate-y-1.5 hover:shadow-xl',
        glassSurface,
      )}
    >
      <div className="relative flex h-40 items-center justify-center overflow-hidden" style={colorPanel(course.color)}>
        <span aria-hidden="true" className="absolute -top-14 -left-10 h-44 w-44 rounded-full bg-white/15" />
        <span aria-hidden="true" className="absolute -right-8 -bottom-20 h-52 w-52 rounded-full bg-black/10" />
        <CourseThumb course={course} className="relative h-24 w-24 rounded-3xl p-2.5 text-5xl shadow-xl ring-4 ring-white/25 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3" />
        {inviting && course.isNew && <span className="absolute top-4 right-4 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-indigo-700 shadow-md">{t('lessonCourses.newCourse')}</span>}
        {!showProgress && !course.isPublished && (
          <span className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-amber-300 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap text-slate-900 shadow-md">
            <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
            {t('coursePublish.draft')}
          </span>
        )}
        {step !== undefined && (
          <span className="absolute top-4 left-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg font-extrabold text-slate-900 shadow-md">{step}</span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              {/* after:inset-0 stretches the link over the whole card, so any place on it can be pressed. */}
              {/* draggable: otherwise the browser drags the address of the link instead of the card. */}
              <Link to={to} onClick={onOpen} draggable={false} className="line-clamp-2 focus:outline-none after:absolute after:inset-0">
                {course.title}
              </Link>
            </h3>
            <p className="mt-1.5 line-clamp-2 text-sm text-slate-500 dark:text-[#9AA3C4]">{course.description || t('lessonCourses.defaultDesc')}</p>
          </div>
          {!inviting && <span
            aria-hidden="true"
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:translate-x-1',
              finished ? 'bg-emerald-500 text-white' : 'bg-[#FFC83D] text-slate-900',
            )}
          >
            {finished ? <Check className="h-5 w-5" strokeWidth={3} /> : <ArrowRight className="h-5 w-5" strokeWidth={2.5} />}
          </span>}
        </div>

        <div className="mt-auto pt-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-[#C3CAE6]">
            <BookOpen aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400 dark:text-[#9AA3C4]" />
            {showProgress && !inviting ? t('lessonCourses.progress', { done, total }) : t('lessonCourses.lessonCount', { n: total })}
            {hasFreeLesson && <span className="ml-auto rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">{t('courseUnlock.freeLesson')}</span>}
            {!showProgress && <span className="ml-auto rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">{course.price > 0 ? fmt.currency(course.price) : t('lessonCourses.freeCourse')}</span>}
          </p>
          {inviting && (
            // Only looks like a button: the link above covers the whole card.
            <span className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-[#FFC83D] px-4 py-3.5 text-base font-bold text-slate-900 transition-colors group-hover:bg-[#FFD666]">
              {empty ? <Eye aria-hidden="true" className="h-5 w-5 shrink-0" /> : closed ? <Lock aria-hidden="true" className="h-5 w-5 shrink-0" /> : <GraduationCap aria-hidden="true" className="h-5 w-5 shrink-0" />}
              {empty ? t('coursePublish.look') : closed ? t('courseUnlock.open', { price: fmt.currency(course.price) }) : t('lessonCourses.enroll')}
            </span>
          )}
          {showProgress && !inviting && (
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-[#232D52]">
              <div className={cn('h-full rounded-full', finished ? 'bg-emerald-500' : 'bg-indigo-500 dark:bg-[#8B7DFF]')} style={{ width: `${percent}%` }} />
            </div>
          )}
        </div>
      </div>

      {(onMoveBack || onMoveForward) && (
        // Shown on hover and keyboard focus, and always on touch screens, where a card cannot be dragged.
        <div className="absolute top-26 left-4 z-10 flex gap-2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
          {onMoveBack && (
            <button type="button" onClick={onMoveBack} aria-label={`${t('lessonCourses.moveBack')}: ${course.title}`} title={t('lessonCourses.moveBack')} className={cn(ADMIN_BUTTON, 'hover:text-indigo-600')}>
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          {onMoveForward && (
            <button type="button" onClick={onMoveForward} aria-label={`${t('lessonCourses.moveForward')}: ${course.title}`} title={t('lessonCourses.moveForward')} className={cn(ADMIN_BUTTON, 'hover:text-indigo-600')}>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {(onEdit || onTogglePublished || onDelete || onTakeOut) && (
        // z-10: above the stretched link, so these buttons do not open the course.
        <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
          {onEdit && (
            <button type="button" onClick={onEdit} aria-label={`${t('common.edit')}: ${course.title}`} className={cn(ADMIN_BUTTON, 'hover:text-indigo-600')}>
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {onTogglePublished && (
            <button
              type="button"
              onClick={onTogglePublished}
              aria-label={`${t(course.isPublished ? 'coursePublish.hide' : 'coursePublish.publish')}: ${course.title}`}
              title={t(course.isPublished ? 'coursePublish.hide' : 'coursePublish.publish')}
              className={cn(ADMIN_BUTTON, 'hover:text-indigo-600')}
            >
              {course.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={onDelete} aria-label={`${t('common.delete')}: ${course.title}`} className={cn(ADMIN_BUTTON, 'hover:text-rose-600')}>
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {onTakeOut && (
            <button type="button" onClick={onTakeOut} aria-label={`${t('courseIncludes.remove')}: ${course.title}`} className={cn(ADMIN_BUTTON, 'hover:text-rose-600')}>
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      )}
    </article>
  );
};

/** The last card for admins: "+" creates a new course. */
export const AddLessonCourseCard: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-64 cursor-pointer flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-slate-300 text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50/60 focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none dark:border-[#2C3866] dark:text-[#C3CAE6] dark:hover:border-[#7C6CFF] dark:hover:bg-[#141C36]"
    >
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-white transition-transform duration-200 group-hover:scale-110">
        <Plus className="h-8 w-8" strokeWidth={2.5} />
      </span>
      <span className="font-semibold">{t('lessonCourses.addCourse')}</span>
    </button>
  );
};
