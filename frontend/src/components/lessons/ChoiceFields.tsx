import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { CHOICE_COUNT, CHOICE_LETTERS } from '../../lib/questions';
import type { LessonExercise } from '../../types';

/** Admin: the four answers of a test question; the round button marks the right one. */
export const ChoiceFields: React.FC<{
  item: LessonExercise;
  name: string;
  onChange: (patch: Pick<LessonExercise, 'setup' | 'solution'>) => void;
}> = ({ item, name, onChange }) => {
  const { t } = useLanguage();
  const lines = item.setup.split('\n');
  const answers = Array.from({ length: CHOICE_COUNT }, (_, i) => lines[i] ?? '');
  const right = item.solution ? answers.indexOf(item.solution) : -1;

  const rename = (i: number, text: string) =>
    onChange({ setup: answers.map((a, j) => (j === i ? text : a)).join('\n'), solution: i === right ? text : item.solution });

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">{t('exercises.choiceLegend')}</legend>
      {answers.map((answer, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            type="radio"
            name={name}
            checked={i === right}
            disabled={!answer.trim()}
            onChange={() => onChange({ setup: answers.join('\n'), solution: answer })}
            aria-label={t('exercises.choiceRight', { letter: CHOICE_LETTERS[i] })}
            className="h-4 w-4 shrink-0 accent-emerald-600"
          />
          <input
            value={answer}
            onChange={(e) => rename(i, e.target.value)}
            aria-label={CHOICE_LETTERS[i]}
            placeholder={CHOICE_LETTERS[i]}
            className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-indigo-400 focus:outline-none dark:bg-[#0F1530] dark:text-white ${
              i === right ? 'border-emerald-500' : 'border-slate-200 dark:border-[#2C3866]'
            }`}
          />
        </div>
      ))}
    </fieldset>
  );
};
