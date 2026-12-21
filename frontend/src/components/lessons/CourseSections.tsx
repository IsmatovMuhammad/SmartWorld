import React, { useState } from 'react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { TranslationKey } from '../../i18n';
import type { CourseSection, LessonCourseDetail } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { shade } from './LessonCourseParts';

/** Section names offered with one tap when adding a section; the admin can type any other. */
const SECTION_SUGGESTIONS: TranslationKey[] = [
  'lessonCourses.sectionLecture',
  'lessonCourses.sectionLesson',
  'lessonCourses.sectionPractice',
];

/** A lecture section ("Lecture", "Лекция", "Лексия"…): only there a lesson gets an AI voice-over. */
export const isLectureSection = (title: string) => /lectur|лекци|лексия|лексияҳо/i.test(title.trim());

/** The section a student should see first: the one with their next lesson, else the first. */
export function startSectionId(course: LessonCourseDetail): string | null {
  const working = course.sections.find((s) => s.lessons.some((l) => !l.isCompleted && !l.isLocked));
  return (working ?? course.sections[0])?.id ?? null;
}

/**
 * Tabs for the sections of a course ("Лекция", "Практика"…). Students see their progress and a lock on
 * sections they cannot reach yet; admins get a "+" tab to add a section.
 */
export const SectionTabs: React.FC<{
  course: LessonCourseDetail;
  activeId: string | null;
  onSelect: (id: string) => void;
  student?: boolean;
  onAdd?: () => void;
}> = ({ course, activeId, onSelect, student, onAdd }) => {
  const { t } = useLanguage();
  const color = course.color;
  return (
    <div className="flex flex-wrap gap-2.5">
      {course.sections.map((s, i) => {
        const active = s.id === activeId;
        const done = s.lessons.filter((l) => l.isCompleted).length;
        const locked = student && s.lessons.length > 0 && s.lessons.every((l) => l.isLocked);
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            aria-pressed={active}
            className={`flex items-center gap-2.5 rounded-2xl border-2 px-3 py-2 text-left transition-[transform,box-shadow] duration-100 active:scale-[0.98] ${
              active
                ? 'text-white'
                : 'border-slate-200 bg-white text-slate-700 shadow-[0_8px_20px_-10px_#E2E8F0] hover:bg-slate-50 dark:border-[#2C3866] dark:bg-[#141C36] dark:text-slate-100 dark:shadow-[0_8px_20px_-10px_#1E2A55] dark:hover:bg-[#1A2142]'
            }`}
            style={active ? { backgroundColor: color, borderColor: color, boxShadow: `0 10px 24px -12px ${shade(color)}` } : undefined}
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black"
              style={active ? { backgroundColor: 'rgba(255,255,255,0.25)' } : { backgroundColor: `${color}22`, color: shade(color, 0.7) }}
            >
              {locked ? <Lock className="h-4 w-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className="block max-w-[180px] truncate text-sm font-extrabold leading-tight">{s.title}</span>
              <span className={`block text-xs font-bold ${active ? 'text-white/80' : 'opacity-60'}`}>
                {student
                  ? t('lessonCourses.progress', { done, total: s.lessons.length })
                  : t('lessonCourses.lessonCount', { n: s.lessons.length })}
              </span>
            </span>
          </button>
        );
      })}
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 px-4 py-2 text-sm font-extrabold text-slate-500 transition hover:border-slate-400 hover:text-slate-700 dark:border-[#2C3866] dark:text-slate-300 dark:hover:text-white"
        >
          <Plus className="h-4 w-4" strokeWidth={3} />
          {t('lessonCourses.addSection')}
        </button>
      )}
    </div>
  );
};

/** Title row of the selected section for admins: its name with rename and delete. */
export const SectionHeader: React.FC<{ section: CourseSection; onRename: () => void; onDelete: () => void }> = ({
  section,
  onRename,
  onDelete,
}) => {
  const { t } = useLanguage();
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 dark:border-[#232D52] dark:bg-[#141C36]">
      <p className="truncate text-lg font-extrabold text-slate-800 dark:text-white">{section.title}</p>
      <div className="flex shrink-0 gap-1">
        <button
          type="button"
          onClick={onRename}
          aria-label={t('lessonCourses.renameSection')}
          title={t('lessonCourses.renameSection')}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1A2142] dark:hover:text-white"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={t('lessonCourses.deleteSection')}
          title={t('lessonCourses.deleteSection')}
          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/** Name a new section, or rename one. Offers "Лекция", "Урок", "Практика" with one tap. */
export const SectionNameModal: React.FC<{
  open: boolean;
  initial: string;
  editing: boolean;
  saving: boolean;
  onSubmit: (title: string) => void;
  onClose: () => void;
}> = ({ open, initial, editing, saving, onSubmit, onClose }) => {
  const { t } = useLanguage();
  const [title, setTitle] = useState(initial);
  React.useEffect(() => {
    if (open) setTitle(initial);
  }, [open, initial]);
  return (
    <Modal open={open} onClose={onClose} title={editing ? t('lessonCourses.renameSection') : t('lessonCourses.addSection')} maxWidth="sm">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) onSubmit(title.trim());
        }}
      >
        <Input label={t('lessonCourses.sectionName')} value={title} maxLength={80} required autoFocus onChange={(e) => setTitle(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {SECTION_SUGGESTIONS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTitle(t(key))}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-600 hover:border-indigo-300 hover:text-indigo-700 dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-300 dark:hover:text-white"
            >
              {t(key)}
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={saving}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
