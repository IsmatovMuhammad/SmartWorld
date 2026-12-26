import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Loader2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { searchable } from '../../lib/searchText';
import { useApi } from '../../lib/useApi';
import type { CourseLesson, CourseSection, LessonCourse, LessonCourseDetail } from '../../types';

/** The lesson the assistant works with, and where it lies. */
export interface LessonTarget {
  course: LessonCourseDetail;
  section: CourseSection;
  lesson: CourseLesson;
}

interface MenuItem {
  id: string;
  label: string;
  /** Choosing it closes the menu: a lesson, or a course when only a course is needed. */
  isLast: boolean;
  choose: () => void;
}

/**
 * The list that opens when the admin types "/" in the assistant: course, then section, then lesson.
 * The text after "/" filters the open level. Arrows, Enter, Backspace (one level up) and Escape work
 * while the cursor stays in the message box.
 */
export const SlashLessonMenu: React.FC<{
  query: string;
  /** A level was opened or left: the text typed after "/" is no longer needed. */
  onLevelChange: () => void;
  onPick: (target: LessonTarget) => void;
  /** A course with all its lectures was chosen. */
  onPickCourse: (course: LessonCourse) => void;
  /** Only a course is needed: the list ends at the courses. */
  courseOnly?: boolean;
  onClose: () => void;
}> = ({ query, onLevelChange, onPick, onPickCourse, courseOnly = false, onClose }) => {
  const { t } = useLanguage();
  const [course, setCourse] = useState<LessonCourse | null>(null);
  const [section, setSection] = useState<CourseSection | null>(null);
  const [active, setActive] = useState(0);
  const courses = useApi(() => adminApi.lessonCourses());
  const detail = useApi(async () => (course ? adminApi.lessonCourse(course.id) : null), [course?.id]);

  // Until the chosen course arrives, the old one must not be shown under its name.
  const openCourse = course && detail.data?.id === course.id ? detail.data : null;
  const error = courses.error ?? detail.error;
  const loading = !error && (course ? !openCourse : !courses.data);

  const levelItems = (): MenuItem[] => {
    if (openCourse && section)
      return section.lessons.map((lesson) => ({
        id: lesson.id,
        label: `${lesson.emoji} ${lesson.title}`,
        isLast: true,
        choose: () => onPick({ course: openCourse, section, lesson }),
      }));
    if (course)
      return [
        { id: course.id, label: t('ai.slashAll'), isLast: true, choose: () => onPickCourse(course) },
        ...(openCourse?.sections ?? []).map((s) => ({ id: s.id, label: s.title, isLast: false, choose: () => setSection(s) })),
      ];
    return (courses.data ?? []).map((c) => ({
      id: c.id,
      label: `${c.emoji} ${c.title}`,
      isLast: courseOnly,
      choose: () => (courseOnly ? onPickCourse(c) : setCourse(c)),
    }));
  };
  const items = levelItems().filter((item) => searchable(item.label).includes(searchable(query)));

  useEffect(() => setActive(0), [query, course, section]);

  const choose = (item: MenuItem) => {
    item.choose();
    if (!item.isLast) onLevelChange();
  };

  const goUp = () => {
    if (section) setSection(null);
    else setCourse(null);
    onLevelChange();
  };

  /** Returns true when the key belongs to the menu, so the message box must not get it. */
  const handleKey = (key: string): boolean => {
    if (key === 'Escape') onClose();
    else if (key === 'Backspace' && !query && course) goUp();
    else if (key === 'ArrowDown' && items.length) setActive((active + 1) % items.length);
    else if (key === 'ArrowUp' && items.length) setActive((active - 1 + items.length) % items.length);
    else if (key === 'Enter' && items[active]) choose(items[active]);
    // While the list loads, Enter must not send "/" to the AI.
    else return key === 'Enter' && loading;
    return true;
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.shiftKey || !handleKey(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Capture phase: the menu sees the key before the message box does.
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  return (
    <div className="absolute inset-x-0 bottom-full z-20 mb-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 text-xs font-extrabold text-slate-500 dark:border-slate-800 dark:text-slate-400">
        {course && (
          <button type="button" onClick={goUp} aria-label={t('common.previous')} className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        <span className="truncate">{[t(courseOnly ? 'ai.whichCourse' : 'lessonCourses.adminTitle'), course?.title, section?.title].filter(Boolean).join(' › ')}</span>
      </div>
      <div role="listbox" aria-label={t('lessonCourses.adminTitle')} className="max-h-64 overflow-y-auto p-1.5">
        {loading && <Loader2 className="mx-auto my-3 h-5 w-5 animate-spin text-slate-400" />}
        {error && <p className="p-3 text-sm font-bold text-rose-600 dark:text-rose-400">{error}</p>}
        {!loading && !error && items.length === 0 && <p className="p-3 text-sm text-slate-500 dark:text-slate-400">{t('ai.slashEmpty')}</p>}
        {items.map((item, i) => (
          <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={i === active}
            // Keeps the cursor in the message box.
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => setActive(i)}
            onClick={() => choose(item)}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold ${
              i === active ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200' : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.isLast ? <FileText className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
          </button>
        ))}
      </div>
    </div>
  );
};
