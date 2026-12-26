import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { cn } from '../../lib/format';
import type { LessonCourse } from '../../types';
import { CourseIconGlyph, CourseImage } from '../lessons/CourseImage';

/** The small picture of a course. */
const CourseThumb: React.FC<{ course: LessonCourse }> = ({ course }) => {
  if (course.hasImage) {
    return <CourseImage courseId={course.id} version={course.imageVersion} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain! p-0.5" />;
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl text-white"
      style={{ backgroundColor: course.color }}
    >
      <CourseIconGlyph value={course.emoji} className="h-6 w-6" />
    </span>
  );
};

interface CoursePickerProps {
  /** At least one course. */
  courses: LessonCourse[];
  /** The id of a course. */
  value: string;
  onChange: (id: string) => void;
}

/** Our own dropdown instead of <select>: the browser draws the list of a <select> itself and it cannot be styled. */
export const CoursePicker: React.FC<CoursePickerProps> = ({ courses, value, onChange }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const current = courses.find((c) => c.id === value) ?? courses[0];

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const closeOutside = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const moveFocus = (step: 1 | -1) => {
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + step + items.length) % items.length]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (open) moveFocus(e.key === 'ArrowDown' ? 1 : -1);
      else setOpen(true);
    } else if (e.key === 'Escape' && open) {
      close();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          'flex w-full cursor-pointer items-center gap-3 rounded-2xl border bg-slate-50 p-2 pr-4 text-left transition hover:border-indigo-300 focus-visible:ring-2 focus-visible:ring-indigo-500/50 focus-visible:outline-none dark:bg-[#1A2142] dark:hover:border-[#7C6CFF]',
          open ? 'border-indigo-400 dark:border-[#7C6CFF]' : 'border-slate-200 dark:border-[#2C3866]',
        )}
      >
        <CourseThumb key={current.id} course={current} />
        <span className="min-w-0 flex-1 truncate font-semibold text-slate-900 dark:text-white">{current.title}</span>
        <ChevronDown aria-hidden="true" className={cn('h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          ref={listRef}
          role="menu"
          aria-label={t('student.dashboard.learningPath')}
          className="absolute inset-x-0 top-full z-30 mt-2 max-h-72 space-y-1 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10 dark:border-[#2C3866] dark:bg-[#1A2142] dark:shadow-black/40"
        >
          {courses.map((o) => {
            const active = o.id === current.id;
            return (
              <button
                key={o.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChange(o.id);
                  close();
                }}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 pr-3 text-left transition-colors focus:outline-none',
                  active
                    ? 'bg-indigo-50 text-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500/50 dark:bg-[#2A2370] dark:text-white'
                    : 'text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100 dark:text-[#C3CAE6] dark:hover:bg-white/5 dark:focus-visible:bg-white/5',
                )}
              >
                <CourseThumb course={o} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{o.title}</span>
                  <span className="block text-xs text-slate-500 dark:text-[#9AA3C4]">
                    {t('lessonCourses.progress', { done: o.completedLessons, total: o.lessonCount })}
                  </span>
                </span>
                {active && <Check aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
