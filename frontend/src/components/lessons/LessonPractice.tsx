import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, ChevronRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useSavedState } from '../../lib/savedState';
import { useTranslatedTasks } from '../../lib/useTranslatedTasks';
import type { CourseLesson, LessonExercise } from '../../types';
import { EditorWorkbench } from '../practice/EditorWorkbench';
import { IdeWorkbench } from '../practice/IdeWorkbench';
import { PlaygroundWorkbench } from '../practice/PlaygroundWorkbench';
import type { WorkbenchProps } from '../practice/PracticeParts';
import { TaskList } from '../practice/TaskList';
import { TaskLanguageSwitch } from '../practice/TaskLanguageSwitch';
import { TextWorkbench } from '../practice/TextWorkbench';

const LEVEL_DOT = ['', 'bg-emerald-400', 'bg-amber-400', 'bg-rose-400'];

/** What the student has done so far, kept in the browser until they come back. */
interface Progress {
  index: number;
  /** By the text of the task, so a task the teacher rewrote starts from the beginning. */
  work: Record<string, { draft: string; solved: boolean }>;
}

const taskKey = (task: LessonExercise) => `${task.prompt}\n${task.setup}`;
/** Code tasks start from their starter code. */
const untouched = (task: LessonExercise) => ({ draft: task.kind === 'code' ? task.setup : '', solved: false });

/**
 * Practice after a lesson, full screen. The student solves the lesson's tasks one by one, from easy to hard:
 * SQL and code tasks in the environment the admin chose (Online Code Editor, IDE or Code Playground), questions
 * with a short answer in the same kind of window. "Я выучил" opens once every task is solved.
 */
export const LessonPractice: React.FC<{
  lesson: CourseLesson;
  saving: boolean;
  /** Not shown for a lesson that is already learned (the practice is then just for training). */
  onDone?: () => void;
  onClose: () => void;
}> = ({ lesson, saving, onDone, onClose }) => {
  const { t } = useLanguage();
  // The original tasks: the student's work is saved by their text, so it stays when the language changes.
  const tasks = lesson.exercises;
  const translated = useTranslatedTasks(lesson.id, tasks);
  const [progress, setProgress] = useSavedState<Progress>(
    `practice_${lesson.id}`,
    () => ({ index: 0, work: {} }),
    // A finished practice that is opened again is for training, so it starts clean.
    (saved) => onDone !== undefined || !tasks.every((x) => saved.work[taskKey(x)]?.solved),
  );
  const index = Math.min(progress.index, tasks.length - 1);
  const work = tasks.map((x) => progress.work[taskKey(x)] ?? untouched(x));
  const solved = work.map((x) => x.solved);
  const setIndex = (next: number) => setProgress((p) => ({ ...p, index: next }));
  const change = (i: number, part: Partial<Progress['work'][string]>) =>
    setProgress((p) => {
      const key = taskKey(tasks[i]);
      return { ...p, work: { ...p.work, [key]: { ...(p.work[key] ?? untouched(tasks[i])), ...part } } };
    });

  const task: LessonExercise | undefined = translated.tasks[index];
  const [menuSlot, setMenuSlot] = useState<HTMLDivElement | null>(null);
  const allSolved = solved.every(Boolean);
  const solvedCount = solved.filter(Boolean).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // The page behind must not scroll, or its scrollbar shows next to the one of this window.
  const open = !!task;
  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

  if (!task) return null;

  const playground = task.kind !== 'text' && task.environment === 'playground';
  const nav = playground ? (
    <TaskList tasks={translated.tasks} solved={solved} index={index} onSelect={setIndex} />
  ) : (
    <div className="space-y-3 p-3">
      <div className="flex flex-wrap gap-1.5">
        {tasks.map((x, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setIndex(i)}
            className={`relative flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold transition ${
              i === index ? 'bg-indigo-500 text-white' : solved[i] ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5 text-slate-400 hover:bg-white/10'
            }`}
            aria-label={t('practice.task', { n: i + 1, total: tasks.length })}
          >
            {solved[i] ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
            <span className={`absolute -bottom-0.5 left-1/2 h-1 w-3 -translate-x-1/2 rounded-full ${LEVEL_DOT[x.difficulty] ?? LEVEL_DOT[1]}`} />
          </button>
        ))}
      </div>
      {solved[index] && index + 1 < tasks.length && (
        <button type="button" onClick={() => setIndex(index + 1)} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-extrabold text-white hover:bg-indigo-400">
          {t('practice.next')}
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  const doneCard = allSolved ? (
    <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
      <p className="mb-3 text-sm font-bold text-emerald-200">🎉 {t('practice.allDone')}</p>
      {onDone ? (
        <button
          type="button"
          onClick={() => onDone()}
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-extrabold text-white transition hover:bg-emerald-400 disabled:opacity-60"
        >
          <Check className="h-4 w-4" strokeWidth={3} />
          {t('lessonCourses.markDone')}
        </button>
      ) : (
        <button type="button" onClick={onClose} className="w-full rounded-xl bg-white/10 px-4 py-3 text-sm font-bold hover:bg-white/15">
          {t('common.close')}
        </button>
      )}
    </div>
  ) : null;

  const props: WorkbenchProps = {
    task,
    solved: solved[index],
    onSolved: () => change(index, { solved: true }),
    draft: work[index].draft,
    onDraft: (text) => change(index, { draft: text }),
    nav,
    languageSwitch: <TaskLanguageSwitch value={translated.language} loading={translated.loading} error={translated.error} onChange={translated.choose} compact={playground} />,
    footer: doneCard,
    menuSlot,
    onNext: index + 1 < tasks.length ? () => setIndex(index + 1) : undefined,
    onPrevious: index > 0 ? () => setIndex(index - 1) : undefined,
    onClose,
  };
  const key = `${index}-${task.id ?? ''}`;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#070B1A] text-white" role="dialog" aria-modal="true" aria-label={t('practice.title')}>
      <div className="flex items-center gap-3 border-b border-white/10 bg-[#0B1130] px-3 py-2">
        <button
          type="button"
          onClick={onClose}
          title="Esc"
          aria-label={t('practice.exit')}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl bg-white/10 px-3 text-sm font-bold text-slate-100 transition hover:bg-rose-500/25 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="max-sm:hidden">{t('practice.exit')}</span>
        </button>
        {/* The menu of the editor; on a phone there is no room for it. */}
        <div ref={setMenuSlot} className="hidden shrink-0 lg:block" />
        <div className="min-w-0 flex-1 lg:text-center">
          <p className="truncate text-sm font-extrabold">
            {t('practice.title')} · {t(task.kind === 'text' ? 'practice.env.editor' : task.environment === 'ide' ? 'practice.env.ide' : task.environment === 'playground' ? 'practice.env.playground' : 'practice.env.editor')}
          </p>
          <p className="truncate text-xs text-slate-400">
            {lesson.title} · {t('practice.task', { n: index + 1, total: tasks.length })}
          </p>
        </div>
        <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-300 sm:inline">
          {t('practice.progress', { done: solvedCount, total: tasks.length })}
        </span>
      </div>
      <div className="h-1 w-full bg-white/5">
        <div className="h-full bg-emerald-400 transition-all" style={{ width: `${(solvedCount / tasks.length) * 100}%` }} />
      </div>

      {task.kind === 'text' ? (
        <TextWorkbench key={key} {...props} />
      ) : task.environment === 'ide' ? (
        <IdeWorkbench key={key} {...props} />
      ) : task.environment === 'playground' ? (
        <PlaygroundWorkbench key={key} {...props} />
      ) : (
        <EditorWorkbench key={key} {...props} />
      )}
    </div>
  );
};
