import React from 'react';
import { CHOICE_LETTERS, choicesOf } from '../../lib/questions';
import type { LessonExercise } from '../../types';

/**
 * The four answers of a test question, side by side when they are short. After checking (locked), the right one is green and a wrong choice is red.
 * The chosen answer is told as it is in the original task; "task" may be its translation.
 */
export const ChoiceOptions: React.FC<{
  task: LessonExercise;
  /** The task before translation; left out when it is not translated. */
  original?: LessonExercise;
  name: string;
  labelledBy: string;
  answer: string;
  locked?: boolean;
  onAnswer: (text: string) => void;
}> = ({ task, original = task, name, labelledBy, answer, locked = false, onAnswer }) => {
  const texts = choicesOf(task);
  const short = texts.every((x) => x.length <= SHORT);
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className={`mt-6 grid gap-3 ${short ? 'sm:grid-cols-2' : ''}`}>
      {choicesOf(original).map((choice, i) => {
        const chosen = answer === choice;
        const tone = locked && choice === original.solution ? 'right' : locked && chosen ? 'wrong' : chosen ? 'chosen' : 'plain';
        return (
          <label
            key={choice}
            className={`flex items-center gap-4 rounded-2xl border-2 border-b-4 p-3.5 transition focus-within:ring-4 focus-within:ring-indigo-500/30 ${locked ? '' : 'cursor-pointer'} ${ROW[tone]}`}
          >
            <input type="radio" name={name} checked={chosen} disabled={locked} onChange={() => onAnswer(choice)} className="sr-only" />
            <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-extrabold ${LETTER[tone]}`}>
              {CHOICE_LETTERS[i]}
            </span>
            <span className="min-w-0 text-base break-words text-slate-800 dark:text-slate-100">{texts[i] ?? choice}</span>
          </label>
        );
      })}
    </div>
  );
};

/** Up to this many letters two answers fit in one row. */
const SHORT = 32;

const ROW = {
  right: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15',
  wrong: 'border-rose-500 bg-rose-50 dark:bg-rose-500/15',
  chosen: 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15',
  plain: 'border-slate-200 hover:border-indigo-300 dark:border-[#2C3866] dark:hover:border-indigo-400',
};

const LETTER = {
  right: 'bg-emerald-600 text-white',
  wrong: 'bg-rose-600 text-white',
  chosen: 'bg-indigo-600 text-white',
  plain: 'bg-slate-100 text-slate-700 dark:bg-[#232D52] dark:text-slate-200',
};
