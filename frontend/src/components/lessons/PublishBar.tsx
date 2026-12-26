import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { LessonCourse } from '../../types';
import { Button } from '../ui/Button';

/** Admin and SuperAdmin, on a course page: says whether students see the course, with the button that changes it. */
export const PublishBar: React.FC<{ course: LessonCourse; saving: boolean; onToggle: () => void }> = ({ course, saving, onToggle }) => {
  const { t } = useLanguage();
  const shown = course.isPublished;
  const Icon = shown ? Eye : EyeOff;
  return (
    <section
      className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 ${
        shown ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10' : 'border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 ${shown ? 'text-emerald-600 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-300'}`} />
        <div className="min-w-0">
          <p className="font-extrabold text-slate-900 dark:text-white">{t(shown ? 'coursePublish.isShown' : 'coursePublish.isDraft')}</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t(shown ? 'coursePublish.shownText' : 'coursePublish.draftText')}</p>
        </div>
      </div>
      <Button type="button" variant={shown ? 'outline' : undefined} isLoading={saving} onClick={onToggle}>
        {t(shown ? 'coursePublish.hide' : 'coursePublish.publish')}
      </Button>
    </section>
  );
};
