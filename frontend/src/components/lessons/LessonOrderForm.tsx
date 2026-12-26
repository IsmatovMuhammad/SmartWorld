import React from 'react';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { AiLanguageSwitch, CONTENT_LANGUAGES } from '../../pages/admin/AdminAiAssistantPage';
import type { CourseLesson } from '../../types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import type { LessonOrder } from './useLessonMaker';

const LESSON_COUNTS = [1, 3, 5];
const TASK_COUNTS = [0, 3, 5, 8];
const FIELD =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100';

/** A row of numbers to choose from. */
const Counts: React.FC<{ label: string; values: number[]; value: number; onChange: (n: number) => void }> = ({ label, values, value, onChange }) => (
  <div role="group" aria-label={label}>
    <p className="mb-1.5 text-sm font-bold text-slate-700 dark:text-slate-200">{label}</p>
    <div className="flex gap-2">
      {values.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={n === value}
          onClick={() => onChange(n)}
          className={`h-11 w-11 rounded-xl text-base font-extrabold transition ${
            n === value ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#232D52] dark:text-slate-200'
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  </div>
);

/** What the lesson is about, how many lessons and tasks, and in which language. */
export const LessonOrderForm: React.FC<{
  order: LessonOrder;
  /** Lessons with a text or a file, to make new lessons from. */
  lectures: CourseLesson[];
  /** False in a lecture and in the AI practice: their lessons have no tasks. */
  withTasks: boolean;
  onChange: (part: Partial<LessonOrder>) => void;
  onSubmit: () => void;
}> = ({ order, lectures, withTasks, onChange, onSubmit }) => {
  const { t } = useLanguage();
  const ready = order.lectureId !== null || order.topic.trim() !== '';
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSubmit();
      }}
    >
      {lectures.length > 0 && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">{t('lessonMaker.source')}</span>
          <select value={order.lectureId ?? ''} onChange={(e) => onChange({ lectureId: e.target.value || null })} className={FIELD}>
            <option value="">{t('lessonMaker.ownTopic')}</option>
            {lectures.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {order.lectureId === null && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">{t('lessonMaker.topic')}</span>
          <textarea value={order.topic} rows={2} onChange={(e) => onChange({ topic: e.target.value })} placeholder={t('lessonMaker.topicExample')} className={`${FIELD} resize-y`} />
        </label>
      )}
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <Counts label={t('lessonMaker.lessons')} values={LESSON_COUNTS} value={order.lessons} onChange={(lessons) => onChange({ lessons })} />
        {withTasks && <Counts label={t('lessonMaker.tasks')} values={TASK_COUNTS} value={order.tasks} onChange={(tasks) => onChange({ tasks })} />}
        <div>
          <p className="mb-1.5 text-sm font-bold text-slate-700 dark:text-slate-200">{t('lessonMaker.language')}</p>
          <AiLanguageSwitch languages={CONTENT_LANGUAGES} value={order.language} onChange={(language) => onChange({ language })} />
        </div>
      </div>
      <Input label={t('lessonMaker.wishes')} value={order.wishes} maxLength={1000} onChange={(e) => onChange({ wishes: e.target.value })} placeholder={t('lessonMaker.wishesExample')} />
      <Button type="submit" disabled={!ready} leftIcon={<Sparkles className="h-5 w-5" />}>
        {t('lessonMaker.make')}
      </Button>
    </form>
  );
};
