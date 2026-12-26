import React from 'react';
import { Plus } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { CourseCategory } from '../../types';
import { Button } from '../ui/Button';
import { PART_LOOK, colorPanel, partOf } from './courseCategoryLook';

/** A part without courses. Admins get a button to add the first one, students read that courses will come. */
export const CourseCategoryEmpty: React.FC<{ category: CourseCategory; onAdd?: () => void }> = ({ category, onAdd }) => {
  const { t } = useLanguage();
  const { icon: Icon, color } = PART_LOOK[partOf(category)];
  return (
    <div className="flex flex-col items-center gap-5 rounded-3xl border-2 border-dashed border-slate-300 px-6 py-14 text-center dark:border-[#2C3866]">
      <span aria-hidden="true" className="flex h-20 w-20 -rotate-6 items-center justify-center rounded-3xl text-white shadow-lg" style={colorPanel(color)}>
        <Icon className="h-10 w-10" />
      </span>
      <p className="max-w-sm text-base text-slate-600 dark:text-[#C3CAE6]">{t(onAdd ? 'lessonCourses.empty' : 'courseCategory.soon')}</p>
      {onAdd && (
        <Button type="button" onClick={onAdd}>
          <Plus className="h-4 w-4" />
          {t('lessonCourses.addCourse')}
        </Button>
      )}
    </div>
  );
};
