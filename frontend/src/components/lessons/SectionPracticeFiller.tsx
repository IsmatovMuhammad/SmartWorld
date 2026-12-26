import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Sparkles, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { writePractice } from '../../lib/practiceWriter';
import { useInstalledLanguages } from '../../lib/useInstalledLanguages';
import { hasCode } from '../../lib/courseCategories';
import type { ContentLanguage, CourseCategory, CourseSection, LessonCourseDetail } from '../../types';
import { AiLanguageSwitch, CONTENT_LANGUAGES } from '../../pages/admin/AdminAiAssistantPage';
import { CodeRunnerWarning } from './CodeRunnerWarning';

const TASKS_PER_LESSON = 3;

/**
 * Admin, in a section that is not a lecture: when some lessons have no practice, students have nothing to solve
 * there. This banner says so and writes checked tasks for all of them in one click (each lesson is saved as soon as
 * its tasks are ready, so closing the page midway keeps what is done).
 */
export const SectionPracticeFiller: React.FC<{
  category: CourseCategory;
  section: CourseSection;
  onChanged: (course: LessonCourseDetail) => void;
}> = ({ category, section, onChanged }) => {
  const { t } = useLanguage();
  const [running, setRunning] = useState(false);
  const [language, setLanguage] = useState<ContentLanguage>('ru');
  const [log, setLog] = useState<{ ok?: boolean; text: string }[]>([]);
  const empty = section.lessons.filter((l) => l.exercises.length === 0);
  const runner = useInstalledLanguages(hasCode(category) && empty.length > 0);

  if (!running && log.length === 0 && empty.length === 0) return null;

  const write = (text: string, ok?: boolean) => setLog((l) => [...l, { text, ok }]);

  const fill = async () => {
    setRunning(true);
    setLog([]);
    let done = 0;
    for (const lesson of empty) {
      write(t('practice.fill.lesson', { title: lesson.title }));
      const { tasks, checks } = await writePractice(
        { lessonId: lesson.id, count: TASKS_PER_LESSON, kind: 'auto', environment: 'editor', deep: true, language },
        (n) => t('practice.rows', { n }),
        (e) => {
          if (e.type === 'works') write(t('exercises.gen.works', { n: e.n }), true);
          else if (e.type === 'broken') write(t('ai.term.practiceDropped', { n: e.n }), false);
          else if (e.type === 'error') write(e.text, false);
        },
      );
      const working = tasks.filter((_, i) => checks[i].ok);
      if (!working.length) {
        write(t('ai.term.practiceNone', { title: lesson.title }), false);
        continue;
      }
      try {
        onChanged(await adminApi.setLessonExercises(lesson.id, working));
        done++;
        write(t('ai.term.practiceSaved', { n: working.length, title: lesson.title }), true);
      } catch (err) {
        write(extractApiError(err), false);
      }
    }
    write(t('practice.fill.done', { n: done, total: empty.length }), done === empty.length);
    setRunning(false);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
      {empty.length > 0 && (
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">{t('practice.fill.title', { n: empty.length })}</p>
            <p className="mt-0.5 text-xs font-bold text-slate-600 dark:text-slate-300">{t('practice.fill.text', { n: TASKS_PER_LESSON })}</p>
            <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{empty.map((l) => l.title).join(' · ')}</p>
          </div>
        </div>
      )}
      {hasCode(category) && !running && empty.length > 0 && <CodeRunnerWarning runner={runner} />}
      <div className="flex flex-wrap items-center gap-3">
        {empty.length > 0 && (
          <button
            type="button"
            onClick={() => void fill()}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-extrabold text-white transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {running ? t('practice.fill.running') : t('practice.fill.button', { n: empty.length })}
          </button>
        )}
        {!running && empty.length > 0 && <AiLanguageSwitch languages={CONTENT_LANGUAGES} value={language} onChange={setLanguage} />}
        {!running && log.length > 0 && (
          <button type="button" onClick={() => setLog([])} className="text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400">
            {t('practice.fill.hideLog')}
          </button>
        )}
      </div>
      {running && <p className="text-xs font-bold text-amber-700 dark:text-amber-300">{t('practice.fill.wait')}</p>}
      {log.length > 0 && (
        <ul className="max-h-48 space-y-0.5 overflow-y-auto rounded-xl bg-white/70 p-2.5 font-mono text-[12px] dark:bg-black/30">
          {log.map((l, i) => (
            <li key={i} className={`flex gap-1.5 ${l.ok === false ? 'text-rose-600 dark:text-rose-400' : l.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}>
              {l.ok === true ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : l.ok === false ? <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <span className="w-3.5 shrink-0">›</span>}
              <span>{l.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
