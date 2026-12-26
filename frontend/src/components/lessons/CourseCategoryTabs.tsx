import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { CLUSTERS, categoryOf, coursesIn, isCluster } from '../../lib/courseCategories';
import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import type { CourseCategory, LessonCourse } from '../../types';
import { PART_LOOK, colorPanel, partOf, type CoursePart } from './courseCategoryLook';

const PRESSABLE = 'cursor-pointer transition duration-200 focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none';

/** The three parts of the Lessons page, and the clusters 1-5 inside the second one. Each shows how many courses it has. */
export const CourseCategoryTabs: React.FC<{
  value: CourseCategory;
  courses: LessonCourse[];
  onChange: (category: CourseCategory) => void;
}> = ({ value, courses, onChange }) => {
  const { t } = useLanguage();
  const openPart = partOf(value);

  const parts: { id: CoursePart; opens: CourseCategory }[] = [
    { id: 'programming', opens: 'programming' },
    { id: 'clusters', opens: isCluster(value) ? value : 'cluster1' },
    { id: 'languages', opens: 'languages' },
  ];

  return (
    <div className="space-y-4">
      <div role="group" aria-label={t('courseCategory.label')} className="grid gap-3 md:grid-cols-3 md:gap-5">
        {parts.map(({ id, opens }) => {
          const { icon: Icon, color } = PART_LOOK[id];
          const active = id === openPart;
          const total = courses.filter((c) => partOf(categoryOf(c)) === id).length;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opens)}
              style={active ? colorPanel(color) : undefined}
              className={cn(
                PRESSABLE,
                'group relative flex items-center gap-4 overflow-hidden rounded-3xl p-4 text-left md:min-h-40 md:flex-col md:items-start md:justify-between md:p-6',
                active ? 'text-white shadow-lg' : cn(glassSurface, 'hover:-translate-y-1 hover:shadow-lg'),
              )}
            >
              <Icon
                aria-hidden="true"
                strokeWidth={1.5}
                className={cn(
                  'absolute -right-5 -bottom-7 h-32 w-32 -rotate-12 transition-transform duration-300 group-hover:scale-110',
                  active ? 'text-white/15' : 'text-slate-900/[0.04] dark:text-white/[0.04]',
                )}
              />
              <span
                className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white"
                style={{ backgroundColor: active ? 'rgb(255 255 255 / 0.2)' : color }}
              >
                <Icon className="h-6 w-6" />
              </span>
              <span className="relative min-w-0 flex-1 md:flex-none">
                <span className={cn('block text-base font-bold md:text-lg', !active && 'text-slate-900 dark:text-white')}>{t(`courseCategory.${id}`)}</span>
                <span className={cn('mt-0.5 block text-sm', active ? 'text-white/85' : 'text-slate-500 dark:text-[#9AA3C4]')}>{t(`courseCategory.${id}Hint`)}</span>
              </span>
              <span
                className={cn(
                  'relative flex h-8 min-w-8 items-center justify-center rounded-full px-2.5 text-sm font-bold md:absolute md:top-6 md:right-6',
                  active ? 'bg-white/20' : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-[#C3CAE6]',
                )}
              >
                {total}
              </span>
            </button>
          );
        })}
      </div>

      {openPart === 'clusters' && (
        <div role="group" aria-label={t('courseCategory.clusters')} className="grid grid-cols-5 gap-2 lg:gap-3">
          {CLUSTERS.map((cluster, i) => {
            const active = cluster === value;
            const name = t(`courseCategory.${cluster as 'cluster1'}`);
            return (
              <button
                key={cluster}
                type="button"
                aria-pressed={active}
                aria-label={`${t('courseCategory.clusterN', { n: i + 1 })}: ${name}`}
                title={name}
                onClick={() => onChange(cluster)}
                style={active ? { backgroundColor: PART_LOOK.clusters.color } : undefined}
                className={cn(
                  PRESSABLE,
                  'flex items-center justify-center gap-3 rounded-2xl p-3 text-left lg:justify-start',
                  active ? 'text-white shadow-md' : cn(glassSurface, 'hover:border-teal-500 dark:hover:border-teal-500'),
                )}
              >
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold',
                    active ? 'bg-white text-teal-800' : 'bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300',
                  )}
                >
                  {i + 1}
                </span>
                {/* On small screens only the number: the heading below names the open cluster. */}
                <span className="hidden min-w-0 lg:block">
                  <span className={cn('line-clamp-2 text-sm leading-snug font-semibold', !active && 'text-slate-700 dark:text-[#C3CAE6]')}>{name}</span>
                  <span className={cn('text-xs', active ? 'text-white/85' : 'text-slate-500 dark:text-[#9AA3C4]')}>
                    {t('courseCategory.courseCount', { n: coursesIn(courses, cluster).length })}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/** "Кластер 2 · Экономика и география": the full name of a category, for headings and the course form. */
export const useCategoryName = () => {
  const { t } = useLanguage();
  return (category: CourseCategory) => {
    const name = t(`courseCategory.${category as 'cluster1'}`);
    return isCluster(category) ? `${t('courseCategory.clusterN', { n: CLUSTERS.indexOf(category) + 1 })} · ${name}` : name;
  };
};
