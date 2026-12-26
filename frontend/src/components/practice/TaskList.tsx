import React from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { LessonExercise } from '../../types';

const LEVEL_DOT = ['', 'bg-emerald-400', 'bg-amber-400', 'bg-rose-400'];

/** The tasks of a lesson as a column of cards: number, level and the beginning of the text. On a phone, a row. */
export const TaskList: React.FC<{
  tasks: LessonExercise[];
  solved: boolean[];
  index: number;
  onSelect: (index: number) => void;
}> = ({ tasks, solved, index, onSelect }) => {
  const { t } = useLanguage();
  return (
    <div className="p-4">
      <p className="mb-3 flex items-baseline justify-between text-base font-extrabold text-white">
        {t('practice.ide.task')}
        <span className="text-xs font-bold text-slate-400">
          {solved.filter(Boolean).length} / {tasks.length}
        </span>
      </p>
      <div className="flex gap-2 max-lg:overflow-x-auto max-lg:pb-1 lg:flex-col">
        {tasks.map((task, i) => (
          <button
            key={task.id ?? i}
            type="button"
            onClick={() => onSelect(i)}
            aria-current={i === index}
            aria-label={t('practice.task', { n: i + 1, total: tasks.length })}
            className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition max-lg:w-52 max-lg:shrink-0 ${
              i === index ? 'border-indigo-400/70 bg-indigo-500/15' : 'border-transparent hover:bg-white/5'
            }`}
          >
            <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white ${solved[i] ? 'bg-emerald-600' : i === index ? 'bg-indigo-500' : 'bg-white/10'}`}>
              {solved[i] ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
              <span className={`absolute -bottom-0.5 left-1/2 h-1 w-3 -translate-x-1/2 rounded-full ${LEVEL_DOT[task.difficulty] ?? LEVEL_DOT[1]}`} />
            </span>
            <span className={`line-clamp-2 min-w-0 text-[13px] leading-snug ${i === index ? 'text-slate-100' : 'text-slate-400'}`}>{task.prompt}</span>
          </button>
        ))}
      </div>
      {solved[index] && index + 1 < tasks.length && (
        <button type="button" onClick={() => onSelect(index + 1)} className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-500 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-400">
          {t('practice.next')}
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
