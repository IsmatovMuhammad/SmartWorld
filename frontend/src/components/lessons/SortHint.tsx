import React from 'react';
import { Move } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

/** Tells admins that the cards below can be moved. */
export const SortHint: React.FC = () => {
  const { t } = useLanguage();
  return (
    <p className="mb-5 flex items-center gap-2 text-sm text-slate-500 dark:text-[#9AA3C4]">
      <Move aria-hidden="true" className="h-4 w-4 shrink-0" />
      {t('lessonCourses.sortHint')}
    </p>
  );
};
