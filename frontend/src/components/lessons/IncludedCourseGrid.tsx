import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { countForm } from '../../lib/countForm';
import type { IncludedCourse, LessonCourse } from '../../types';
import { AddLessonCourseCard, LessonCourseCard } from './LessonCourseCard';
import { SortableCards } from './SortableCards';
import { SortHint } from './SortHint';

/** Marks the place of the course name in the translated text, so the name can be coloured. */
const NAME_MARK = '\u0000';

/** "To study .NET, take the first 2 courses": the big text above the cards, with the name of the course in colour. */
const Heading: React.FC<{ name: string; count: number }> = ({ name, count }) => {
  const { t } = useLanguage();
  const [before, after] = t(`courseIncludes.heading${countForm(count)}`, { name: NAME_MARK, n: count }).split(NAME_MARK);
  return (
    <header className="mb-8 max-w-4xl sm:mb-10">
      <h1 className="text-3xl leading-tight font-extrabold text-balance break-words text-slate-900 sm:text-4xl lg:text-5xl lg:leading-[1.15] dark:text-white">
        {before}
        <span className="bg-gradient-to-r from-violet-600 to-indigo-500 bg-clip-text text-transparent dark:from-violet-400 dark:to-sky-300">{name}</span>
        {after}
      </h1>
      <p className="mt-4 text-base text-slate-600 sm:text-lg dark:text-[#C3CAE6]">{t('courseIncludes.afterwards', { name })}</p>
    </header>
  );
};

interface IncludedCourseGridProps {
  /** The outer course (".NET"); its own lessons are the last card. */
  outer: LessonCourse;
  items: IncludedCourse[];
  linkTo: (courseId: string) => string;
  /** For students: their progress in each course. */
  showProgress?: boolean;
  /** For students: called when the outer course's own card is pressed; preventDefault() keeps it closed. */
  onOpenOuter?: (event: React.MouseEvent) => void;
  /** For admins: change the name, take a course out, and the "+" card. */
  onRename?: (item: IncludedCourse) => void;
  onRemove?: (item: IncludedCourse) => void;
  onAdd?: () => void;
  /** For admins: called with the new order after a card was moved. */
  onReorder?: (items: IncludedCourse[]) => void;
  /** The last change is still being saved. */
  busy?: boolean;
  /** Shown between the heading and the cards: the price of all the courses together. */
  children?: React.ReactNode;
}

/** The first screen of a course with other courses inside. Students and admins see the same cards. */
export const IncludedCourseGrid: React.FC<IncludedCourseGridProps> = ({ outer, items, linkTo, showProgress, onOpenOuter, onRename, onRemove, onAdd, onReorder, busy, children }) => (
  <>
    <Heading name={outer.title} count={items.length} />
    {children}
    {onReorder && items.length > 1 && <SortHint />}
    <div className="grid gap-6 md:grid-cols-2 lg:gap-8 xl:grid-cols-3">
      <SortableCards items={items} onReorder={onReorder} disabled={busy}>
        {(item, i, moves) => (
          <LessonCourseCard
            course={{ ...item.course, title: item.title }}
            step={i + 1}
            showProgress={showProgress}
            to={linkTo(item.course.id)}
            onEdit={onRename && (() => onRename(item))}
            onTakeOut={onRemove && (() => onRemove(item))}
            {...moves}
          />
        )}
      </SortableCards>
      <LessonCourseCard course={outer} step={items.length + 1} showProgress={showProgress} to={linkTo(outer.id)} onOpen={onOpenOuter} />
      {onAdd && <AddLessonCourseCard onClick={onAdd} />}
    </div>
  </>
);
