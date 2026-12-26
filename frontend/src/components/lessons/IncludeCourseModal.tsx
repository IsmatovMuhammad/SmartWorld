import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { cn } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import type { IncludedCourse, LessonCourse } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { AsyncView } from '../ui/PageParts';
import { CourseThumb } from './CourseThumb';

const MAX_TITLE = 120;

/** One course in the list of the dialog; the chosen one has a check mark. */
const CourseOption: React.FC<{ course: LessonCourse; chosen: boolean; onChoose: () => void }> = ({ course, chosen, onChoose }) => (
  <button
    type="button"
    aria-pressed={chosen}
    onClick={onChoose}
    className={cn(
      'flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition cursor-pointer',
      chosen
        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15'
        : 'border-slate-200 hover:border-indigo-300 dark:border-[#2C3866] dark:hover:border-indigo-400',
    )}
  >
    <CourseThumb course={course} className="h-10 w-10 rounded-lg text-xl" />
    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-white">{course.title}</span>
    {chosen && <Check className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />}
  </button>
);

/** The courses that can still be placed inside: not the outer course itself and not one that is already there. */
const CourseChoice: React.FC<{
  hiddenIds: string[];
  chosen: LessonCourse | null;
  onChoose: (course: LessonCourse) => void;
}> = ({ hiddenIds, chosen, onChoose }) => {
  const { t } = useLanguage();
  const state = useApi(() => adminApi.lessonCourses(), []);
  return (
    <AsyncView state={state}>
      {(courses) => {
        const free = courses.filter((c) => !hiddenIds.includes(c.id));
        if (free.length === 0) return <p className="text-sm text-slate-500 dark:text-slate-400">{t('courseIncludes.noneLeft')}</p>;
        return (
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {free.map((c) => (
              <CourseOption key={c.id} course={c} chosen={c.id === chosen?.id} onChoose={() => onChoose(c)} />
            ))}
          </div>
        );
      }}
    </AsyncView>
  );
};

/** Adds a course inside another one, or (with `editing`) only changes its name there. */
export const IncludeCourseModal: React.FC<{
  open: boolean;
  editing: IncludedCourse | null;
  hiddenIds: string[];
  saving: boolean;
  onSubmit: (courseId: string, title: string) => void;
  onClose: () => void;
}> = ({ open, editing, hiddenIds, saving, onSubmit, onClose }) => {
  const { t } = useLanguage();
  const [chosen, setChosen] = useState<LessonCourse | null>(null);
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (!open) return;
    setChosen(editing?.course ?? null);
    setTitle(editing && editing.title !== editing.course.title ? editing.title : '');
  }, [open, editing]);

  return (
    <Modal open={open} onClose={onClose} title={t(editing ? 'courseIncludes.rename' : 'courseIncludes.add')}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (chosen) onSubmit(chosen.id, title.trim());
        }}
      >
        {!editing && <CourseChoice hiddenIds={hiddenIds} chosen={chosen} onChoose={setChosen} />}
        <Input
          label={t('courseIncludes.name')}
          value={title}
          maxLength={MAX_TITLE}
          placeholder={chosen?.title}
          hint={t('courseIncludes.nameHint')}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={saving} disabled={!chosen || saving}>
            {t(editing ? 'common.save' : 'common.add')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
