import React, { useRef } from 'react';
import { Search, SearchX, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { categoryOf } from '../../lib/courseCategories';
import { matchesSearch } from '../../lib/searchText';
import type { LessonCourse } from '../../types';
import { useCategoryName } from './CourseCategoryTabs';

/** The wide search box under the title of the Lessons page. Escape or the cross empties it. */
export const CourseSearch: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const clear = () => {
    onChange('');
    input.current?.focus();
  };
  return (
    <div className="relative w-full">
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-5 h-6 w-6 -translate-y-1/2 text-indigo-600 dark:text-[#A79BFF]" />
      <input
        ref={input}
        type="text"
        role="searchbox"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && clear()}
        aria-label={t('courseSearch.placeholder')}
        placeholder={t('courseSearch.placeholder')}
        className="h-16 w-full rounded-2xl border-2 border-indigo-200 bg-white pr-14 pl-14 text-lg text-slate-900 transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 focus:outline-none dark:border-[#3D4A85] dark:bg-[#141C36] dark:text-white dark:placeholder:text-[#9AA3C4] dark:focus:border-[#7C6CFF]"
      />
      {value && (
        <button
          type="button"
          onClick={clear}
          aria-label={t('courseSearch.clear')}
          className="absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none dark:text-[#9AA3C4] dark:hover:bg-[#232D52]"
        >
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  );
};

/** Finds courses of all parts by name, description or the name of their part ("кластер 3"). */
export const useCourseSearch = () => {
  const categoryName = useCategoryName();
  return (courses: LessonCourse[], query: string) =>
    courses.filter((c) => matchesSearch(`${c.title} ${c.description ?? ''} ${categoryName(categoryOf(c))}`, query));
};

interface ResultsProps {
  query: string;
  courses: LessonCourse[];
  children: (course: LessonCourse) => React.ReactNode;
}

/** What the search found; stands in place of the parts while the box is not empty. */
export const CourseSearchResults: React.FC<ResultsProps> = ({ query, courses, children }) => {
  const { t } = useLanguage();
  const nothing = courses.length === 0;
  return (
    <section className="space-y-6">
      <h2 aria-live="polite" className="text-xl font-bold break-words text-slate-900 dark:text-white">
        {t('courseSearch.results', { query })}
      </h2>
      {nothing ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-dashed border-slate-300 px-6 py-14 text-center dark:border-[#2C3866]">
          <SearchX aria-hidden="true" className="h-12 w-12 text-slate-400 dark:text-[#9AA3C4]" />
          <p className="max-w-sm text-base text-slate-600 dark:text-[#C3CAE6]">{t('courseSearch.nothing')}</p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {courses.map((c) => (
            <React.Fragment key={c.id}>{children(c)}</React.Fragment>
          ))}
        </div>
      )}
    </section>
  );
};
