import React from 'react';
import { Check, Lock } from 'lucide-react';
import { cn } from '../../lib/format';

export type JourneyState = 'done' | 'current' | 'locked';

/** One step of a course: one of its sections. */
export interface JourneyStep {
  key: string;
  /** Short text in the circle: "1". */
  badge: string;
  title: string;
  subtitle: string;
  done: number;
  total: number;
  state: JourneyState;
}

const CIRCLE: Record<JourneyState, string> = {
  done: 'bg-emerald-500 text-white',
  current: 'bg-indigo-600 text-white ring-4 ring-indigo-500/25 dark:bg-[#7C6CFF] dark:ring-[#7C6CFF]/30',
  locked: 'bg-slate-100 text-slate-400 dark:bg-[#232D52] dark:text-[#7D87AB]',
};

/** A circle on the line, the name of the step and how many of its lessons are finished. */
const StepRow: React.FC<{ step: JourneyStep; isLast: boolean }> = ({ step, isLast }) => {
  const { state } = step;
  return (
    <li className="relative flex items-center gap-4 pb-5 last:pb-0">
      {!isLast && (
        <span
          aria-hidden="true"
          className={cn('absolute top-10 bottom-0 left-5 w-0.5 -translate-x-1/2', state === 'done' ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-[#232D52]')}
        />
      )}
      <span className={cn('relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold', CIRCLE[state])}>
        {state === 'done' ? <Check className="h-5 w-5" strokeWidth={3} /> : state === 'locked' ? <Lock className="h-4 w-4" /> : step.badge}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('truncate font-bold', state === 'locked' ? 'text-slate-500 dark:text-[#9AA3C4]' : 'text-slate-900 dark:text-white')}>{step.title}</p>
        {step.subtitle && <p className="truncate text-sm text-slate-500 dark:text-[#9AA3C4]">{step.subtitle}</p>}
      </div>
      <span className={cn('text-sm font-semibold', state === 'current' ? 'text-indigo-600 dark:text-[#B9B2FF]' : 'text-slate-500 dark:text-[#9AA3C4]')}>
        {step.done}/{step.total}
      </span>
    </li>
  );
};

/** The steps of a course, drawn on one line. */
export const LevelJourney: React.FC<{ steps: JourneyStep[] }> = ({ steps }) => (
  <ol>
    {steps.map((s, i) => (
      <StepRow key={s.key} step={s} isLast={i === steps.length - 1} />
    ))}
  </ol>
);
