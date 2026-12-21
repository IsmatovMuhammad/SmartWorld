import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Eye, Lightbulb, SquareTerminal, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { CourseLesson, LessonExercise } from '../../types';
import { EditorWorkbench } from '../practice/EditorWorkbench';
import { IdeWorkbench } from '../practice/IdeWorkbench';
import { PlaygroundWorkbench } from '../practice/PlaygroundWorkbench';
import { DifficultyBadge, type WorkbenchProps } from '../practice/PracticeParts';

/** After this many wrong tries the student may look at the answer of a text task. */
const TRIES_BEFORE_ANSWER = 3;

/** "Paris." and " paris " are the same typed answer. */
const normalizeAnswer = (v: string) =>
  v
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .replace(/[.;!]+$/, '');

const LEVEL_DOT = ['', 'bg-emerald-400', 'bg-amber-400', 'bg-rose-400'];

/**
 * Practice after a lesson, full screen. The student solves the lesson's tasks one by one, from easy to hard:
 * SQL and code tasks in the environment the admin chose (Online Code Editor, IDE or Code Playground), questions
 * with a short answer in a terminal. "Я выучил" opens once every task is solved.
 */
export const LessonPractice: React.FC<{
  lesson: CourseLesson;
  saving: boolean;
  /** Not shown for a lesson that is already learned (the practice is then just for training). */
  onDone?: () => void;
  onClose: () => void;
}> = ({ lesson, saving, onDone, onClose }) => {
  const { t } = useLanguage();
  const tasks = lesson.exercises;
  const [index, setIndex] = useState(0);
  const [solved, setSolved] = useState<boolean[]>(() => tasks.map(() => false));
  /** What the student wrote for each task (code tasks start from their starter code), kept between tasks. */
  const [drafts, setDrafts] = useState<string[]>(() => tasks.map((x) => (x.kind === 'code' ? x.setup : '')));

  const task: LessonExercise | undefined = tasks[index];
  const allSolved = solved.every(Boolean);
  const solvedCount = solved.filter(Boolean).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!task) return null;
  const markSolved = (i: number) => setSolved((s) => s.map((v, j) => (j === i ? true : v)));

  const nav = (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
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
          onClick={onDone}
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
    onSolved: () => markSolved(index),
    draft: drafts[index] ?? '',
    onDraft: (text) => setDrafts((d) => d.map((v, i) => (i === index ? text : v))),
    nav,
    footer: doneCard,
  };
  const key = `${index}-${task.id ?? ''}`;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#070B1A] text-white" role="dialog" aria-modal="true" aria-label={t('practice.title')}>
      <div className="flex items-center gap-3 border-b border-white/10 bg-[#0B1130] px-4 py-3 sm:px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
          <SquareTerminal className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-extrabold">
            {t('practice.title')} · {t(task.kind === 'text' ? 'practice.env.terminal' : task.environment === 'ide' ? 'practice.env.ide' : task.environment === 'playground' ? 'practice.env.playground' : 'practice.env.editor')}
          </p>
          <p className="truncate text-xs text-slate-400">
            {lesson.title} · {t('practice.task', { n: index + 1, total: tasks.length })}
          </p>
        </div>
        <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-300 sm:inline">
          {t('practice.progress', { done: solvedCount, total: tasks.length })}
        </span>
        <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-rose-500/20 hover:text-rose-300" aria-label={t('common.close')}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="h-1 w-full bg-white/5">
        <div className="h-full bg-emerald-400 transition-all" style={{ width: `${(solvedCount / tasks.length) * 100}%` }} />
      </div>

      {task.kind === 'text' ? (
        <TextTerminal key={key} {...props} />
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

type LineKind = 'cmd' | 'ok' | 'err' | 'info';

/** A question with a short answer: the student types it into a terminal. */
const TextTerminal: React.FC<WorkbenchProps> = ({ task, solved, onSolved, nav, footer }) => {
  const { t } = useLanguage();
  const [lines, setLines] = useState<{ kind: LineKind; text: string }[]>([{ kind: 'info', text: t('practice.typeAnswer') }]);
  const [input, setInput] = useState('');
  const [tries, setTries] = useState(0);
  const [hint, setHint] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const historyPos = useRef(-1);
  const screen = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const print = (kind: LineKind, text: string) => setLines((l) => [...l, { kind, text }]);

  useEffect(() => {
    screen.current?.scrollTo({ top: screen.current.scrollHeight });
  }, [lines]);

  const submit = () => {
    const text = input.trim();
    if (!text) return;
    setInput('');
    setHistory((h) => [text, ...h].slice(0, 50));
    historyPos.current = -1;
    print('cmd', text);
    const word = text.toLowerCase();
    if (word === 'clear') return setLines([]);
    if (word === 'hint' || word === 'подсказка') return print('info', `💡 ${task.hint || t('practice.noHint')}`);
    const answers = task.solution.split('\n').map(normalizeAnswer).filter(Boolean);
    if (answers.includes(normalizeAnswer(text))) {
      print('ok', `✓ ${t('practice.correct')}`);
      if (!solved) onSolved();
    } else {
      setTries((n) => n + 1);
      print('err', `✗ ${t('practice.wrongAnswer')}`);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
    if (e.key === 'ArrowUp' && history.length > 0) {
      e.preventDefault();
      historyPos.current = Math.min(historyPos.current + 1, history.length - 1);
      setInput(history[historyPos.current]);
    }
    if (e.key === 'ArrowDown' && historyPos.current >= 0) {
      e.preventDefault();
      historyPos.current -= 1;
      setInput(historyPos.current >= 0 ? history[historyPos.current] : '');
    }
  };

  const color: Record<LineKind, string> = { cmd: 'text-sky-300', ok: 'text-emerald-400 font-bold', err: 'text-rose-400', info: 'text-slate-400' };

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <aside className="shrink-0 space-y-4 overflow-y-auto border-b border-white/10 p-4 sm:p-6 lg:w-[380px] lg:border-b-0 lg:border-r">
        {nav}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-300">{t('practice.kindText')}</span>
            <DifficultyBadge level={task.difficulty} />
          </div>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-100">{task.prompt}</p>
        </div>
        {hint && task.hint && <p className="rounded-xl bg-amber-400/10 p-3 text-sm text-amber-200">💡 {task.hint}</p>}
        <div className="flex flex-wrap gap-2">
          {!hint && (
            <button type="button" onClick={() => setHint(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/15">
              <Lightbulb className="h-4 w-4" />
              {t('practice.hint')}
            </button>
          )}
          {tries >= TRIES_BEFORE_ANSWER && !solved && (
            <button type="button" onClick={() => print('info', `${t('practice.answerIs')}\n${task.solution.split('\n')[0]}`)} className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/15">
              <Eye className="h-4 w-4" />
              {t('practice.showAnswer')}
            </button>
          )}
        </div>
        {footer}
      </aside>
      <section className="flex min-h-0 flex-1 flex-col p-3 sm:p-5">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
          <div className="flex items-center gap-2 border-b border-white/10 bg-white/[0.04] px-4 py-2">
            <span className="h-3 w-3 rounded-full bg-rose-500/80" />
            <span className="h-3 w-3 rounded-full bg-amber-400/80" />
            <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
            <span className="ml-2 font-mono text-xs text-slate-400">terminal</span>
          </div>
          <div ref={screen} className="min-h-0 flex-1 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed" onClick={() => inputRef.current?.focus()}>
            {lines.map((line, i) => (
              <pre key={i} className={`whitespace-pre-wrap break-words ${color[line.kind]}`}>
                {line.kind === 'cmd' ? (
                  <>
                    <span className="text-emerald-400">&gt; </span>
                    {line.text}
                  </>
                ) : (
                  line.text
                )}
              </pre>
            ))}
            <div className="flex items-center gap-2">
              <span className="select-none text-emerald-400">&gt;</span>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                spellCheck={false}
                autoFocus
                aria-label={t('practice.inputLabel')}
                placeholder={t('practice.answerPlaceholder')}
                className="flex-1 bg-transparent text-sky-200 caret-emerald-400 placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>
        </div>
        <p className="mt-2 px-1 text-[11px] text-slate-500">{t('practice.keysText')}</p>
      </section>
    </div>
  );
};
