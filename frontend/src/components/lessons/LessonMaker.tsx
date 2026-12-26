import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight, Loader2, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { categoryOf, hasCode } from '../../lib/courseCategories';
import { useInstalledLanguages } from '../../lib/useInstalledLanguages';
import type { CourseSection, LessonCourseDetail } from '../../types';
import { Button } from '../ui/Button';
import { CodeRunnerWarning } from './CodeRunnerWarning';
import { isAiPracticeSection, isLectureSection } from './CourseSections';
import { LessonDraftCard } from './LessonDraftCard';
import { LessonOrderForm } from './LessonOrderForm';
import { useLessonMaker, type LessonOrder } from './useLessonMaker';

const CARD = 'rounded-3xl border border-indigo-200 bg-white dark:border-indigo-500/40 dark:bg-[#141C36]';
/** Tasks per lesson at first. A code task takes longer to solve than a card or a question. */
const CODE_TASKS = 3;
const STUDY_TASKS = 5;

/**
 * Admin and SuperAdmin, on a course page: a lesson in three steps. The admin names a topic, reads what the AI has
 * written, and saves it; the practice tasks are then written for every lesson.
 */
export const LessonMaker: React.FC<{
  course: LessonCourseDetail;
  section: CourseSection;
  onChanged: (course: LessonCourseDetail) => void;
  /** True while lessons are being saved and get their tasks. */
  onSaving: (saving: boolean) => void;
}> = ({ course, section, onChanged, onSaving }) => {
  const { t, language } = useLanguage();
  const withCode = hasCode(categoryOf(course));
  const withTasks = !isLectureSection(section.title) && !isAiPracticeSection(section);
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState<LessonOrder>({ lectureId: null, topic: '', lessons: 1, tasks: withTasks ? (withCode ? CODE_TASKS : STUDY_TASKS) : 0, language, wishes: '' });
  const maker = useLessonMaker(course, section, onChanged);
  const runner = useInstalledLanguages(open && withTasks && withCode);
  const lectures = course.sections.flatMap((s) => s.lessons.filter((l) => l.content.trim() || l.files.length > 0));
  const chosen = maker.drafts.filter((d) => d.selected && d.title.trim()).length;
  const saving = maker.step === 'saving';

  useEffect(() => {
    onSaving(saving);
    return () => onSaving(false);
  }, [saving, onSaving]);

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${CARD} group flex w-full cursor-pointer items-center gap-4 p-4 text-left transition hover:border-indigo-400 hover:shadow-lg focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none`}>
        <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white">
          <Sparkles className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-extrabold text-slate-900 dark:text-white">{t('lessonMaker.title')}</span>
          <span className="block text-sm text-slate-600 dark:text-slate-300">{t('lessonMaker.subtitle')}</span>
        </span>
        <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1" />
      </button>
    );

  return (
    <section className={`${CARD} space-y-5 p-5 sm:p-6`} aria-label={t('lessonMaker.title')}>
      <div className="flex items-center gap-3">
        <Sparkles aria-hidden="true" className="h-6 w-6 shrink-0 text-indigo-600 dark:text-indigo-300" />
        <h2 className="min-w-0 flex-1 text-lg font-extrabold text-slate-900 dark:text-white">{t(maker.step === 'check' ? 'lessonMaker.checkTitle' : 'lessonMaker.title')}</h2>
        {(maker.step === 'order' || maker.step === 'done') && (
          <button type="button" onClick={() => setOpen(false)} aria-label={t('common.close')} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1A2142]">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {maker.error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">
          {maker.error}
        </p>
      )}

      {maker.step === 'order' && (
        <>
          {withTasks && withCode && <CodeRunnerWarning runner={runner} />}
          <LessonOrderForm order={order} lectures={lectures} withTasks={withTasks} onChange={(part) => setOrder((o) => ({ ...o, ...part }))} onSubmit={() => void maker.write(order)} />
        </>
      )}

      {(maker.step === 'writing' || saving) && (
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-indigo-50 p-4 dark:bg-indigo-500/15">
          <Loader2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-indigo-600 dark:text-indigo-300" />
          <div className="min-w-0">
            <p className="font-bold break-words text-slate-900 dark:text-white">{maker.status}</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">{t(saving ? 'lessonMaker.waitSaving' : 'lessonMaker.wait')}</p>
          </div>
          <span aria-hidden="true" className="ml-auto shrink-0 text-sm font-bold text-slate-500 tabular-nums dark:text-slate-300">
            {t('lessonMaker.seconds', { n: maker.seconds })}
          </span>
        </div>
      )}

      {maker.step === 'check' && (
        <>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t('lessonMaker.checkText')}</p>
          <ul className="space-y-3">
            {maker.drafts.map((draft, i) => (
              <LessonDraftCard key={i} draft={draft} open={i === 0} onChange={(part) => maker.change(i, part)} />
            ))}
          </ul>
          {course.isPublished && <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">{t('lessonMaker.publishedWarning')}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="button" disabled={chosen === 0} onClick={() => void maker.save(order)}>
              {t(order.tasks > 0 ? 'lessonMaker.saveWithTasks' : 'lessonMaker.save', { n: chosen })}
            </Button>
            <Button type="button" variant="outline" onClick={maker.restart}>
              {t('lessonMaker.again')}
            </Button>
          </div>
        </>
      )}

      {(saving || maker.step === 'done') && maker.made.length > 0 && (
        <ul className="space-y-2">
          {maker.made.map((lesson, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="min-w-0 flex-1 truncate font-bold">{lesson.title}</span>
              {order.tasks > 0 && <span className="shrink-0">{t('lessonMaker.tasksOf', { n: lesson.tasks, total: order.tasks })}</span>}
            </li>
          ))}
        </ul>
      )}

      {maker.step === 'done' && (
        <>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t(order.tasks > 0 ? 'lessonMaker.doneText' : 'lessonMaker.doneNoTasks')}</p>
          <Button
            type="button"
            onClick={() => {
              setOrder((o) => ({ ...o, topic: '', lectureId: null }));
              maker.restart();
            }}
          >
            {t('lessonMaker.more')}
          </Button>
        </>
      )}
    </section>
  );
};
