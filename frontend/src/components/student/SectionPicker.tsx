import React from 'react';
import { BookOpen, Check, GraduationCap, Lock, Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import type { CourseSection } from '../../types';
import { isAiPracticeSection, isLectureSection } from '../lessons/CourseSections';

interface SectionPickerProps {
  sections: CourseSection[];
  activeId: string | null;
  onSelect: (id: string) => void;
}

/** What the student does in a section: reads a lecture, practises with the AI, or takes a lesson. */
const iconOf = (section: CourseSection) => {
  if (isLectureSection(section.title)) return BookOpen;
  return isAiPracticeSection(section) ? Sparkles : GraduationCap;
};

/** The sections of a course ("Лекция", "Урок"…) as big buttons with the student's progress. The open one is coloured. */
export const SectionPicker: React.FC<SectionPickerProps> = ({ sections, activeId, onSelect }) => {
  const { t } = useLanguage();
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2', sections.length > 2 && 'lg:grid-cols-3')}>
      {sections.map((s) => {
        const active = s.id === activeId;
        const total = s.lessons.length;
        const done = s.lessons.filter((l) => l.isCompleted).length;
        const locked = total > 0 && s.lessons.every((l) => l.isLocked);
        const finished = total > 0 && done === total;
        const Icon = iconOf(s);
        const status = total === 0 ? t('lessonCourses.soon') : t('lessonCourses.progress', { done, total });
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            aria-pressed={active}
            className={cn(
              'group relative cursor-pointer overflow-hidden rounded-3xl p-5 text-left transition duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none',
              active ? 'border border-transparent bg-linear-135 from-[#6C5CFF] to-[#3F30B8] text-white shadow-lg shadow-indigo-900/25' : glassSurface,
            )}
          >
            <Icon aria-hidden="true" className={cn('absolute -right-4 -bottom-5 h-28 w-28 -rotate-12', active ? 'text-white/10' : 'text-slate-900/4 dark:text-white/4')} strokeWidth={1.5} />
            <span className="relative flex items-center gap-4">
              <span
                className={cn(
                  'flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105',
                  active ? 'bg-white text-indigo-700' : 'bg-indigo-50 text-indigo-600 dark:bg-[#7C6CFF]/20 dark:text-[#B4AAFF]',
                )}
              >
                <Icon aria-hidden="true" className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block truncate text-lg font-bold', !active && 'text-slate-900 dark:text-white')}>{s.title}</span>
                <span className={cn('mt-0.5 block text-sm', active ? 'text-white/85' : 'text-slate-500 dark:text-[#9AA3C4]')}>{status}</span>
              </span>
              {(finished || locked) && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                    finished ? 'bg-emerald-500 text-white' : active ? 'bg-white/20' : 'bg-slate-100 text-slate-500 dark:bg-[#232D52] dark:text-[#9AA3C4]',
                  )}
                >
                  {finished ? <Check className="h-4 w-4" strokeWidth={3} /> : <Lock className="h-4 w-4" />}
                </span>
              )}
            </span>
            <span className={cn('relative mt-4 block h-2 overflow-hidden rounded-full', active ? 'bg-black/25' : 'bg-slate-100 dark:bg-[#232D52]')}>
              <span
                className={cn('block h-full rounded-full transition-[width] duration-500', finished ? 'bg-emerald-400' : active ? 'bg-[#FFC83D]' : 'bg-indigo-500 dark:bg-[#8B7DFF]')}
                style={{ width: `${total ? (done / total) * 100 : 0}%` }}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
};
