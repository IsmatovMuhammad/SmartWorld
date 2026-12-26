import React from 'react';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTranslatedTasks } from '../../lib/useTranslatedTasks';
import type { CourseLesson, ExerciseKind } from '../../types';
import { PracticeWindow } from '../practice/PracticeWindow';
import { ChoiceQuestion } from './ChoiceQuestion';
import { QuestionLanguage } from './QuestionLanguage';
import { SentenceBuilder } from './SentenceBuilder';
import { StudyResult } from './StudyResult';
import type { StudyTaskProps } from './taskProps';
import { TypedAnswer } from './TypedAnswer';
import { useStudyPractice } from './useStudyPractice';
import { WordCard } from './WordCard';

/** Any other kind is a question with a typed answer. */
const TASKS: Partial<Record<ExerciseKind, React.FC<StudyTaskProps>>> = { word: WordCard, sentence: SentenceBuilder, choice: ChoiceQuestion };

/**
 * The practice of every lesson outside programming, full screen and without a clock: one task at a time, the student
 * sees at once if it is right, and a task they did not know comes again at the end.
 */
export const StudyPractice: React.FC<{
  lesson: CourseLesson;
  saving: boolean;
  /** Not given for a lesson that is already learned: the practice is then only for training. */
  onDone?: (stars: number) => void;
  /** A learned lesson was practised again with a better result than before. */
  onBetter?: (stars: number) => void;
  onClose: () => void;
}> = ({ lesson, saving, onDone, onBetter, onClose }) => {
  const { t } = useLanguage();
  const tasks = lesson.exercises;
  // Cards and sentences teach the words themselves, so they are never translated.
  const canTranslate = tasks.every((x) => x.kind === 'choice' || x.kind === 'text');
  const translated = useTranslatedTasks(lesson.id, tasks, canTranslate);
  const practice = useStudyPractice(lesson.id, tasks, onDone === undefined);
  const { index } = practice;
  const Task = (index !== undefined && TASKS[tasks[index].kind]) || TypedAnswer;

  return (
    <PracticeWindow
      label={`${t('study.title')}: ${lesson.title}`}
      onClose={onClose}
      middle={
        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-label={t('study.progress')}
            aria-valuemin={0}
            aria-valuemax={tasks.length}
            aria-valuenow={practice.done}
            className="h-4 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-[#232D52]"
          >
            <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-500" style={{ width: `${(practice.done / tasks.length) * 100}%` }} />
          </div>
          <p className="shrink-0 text-sm font-extrabold text-slate-700 tabular-nums dark:text-slate-200">
            {practice.done}/{tasks.length}
          </p>
        </div>
      }
      right={canTranslate && <QuestionLanguage value={translated.language} onChange={translated.choose} />}
    >
      {translated.loading && (
        <p role="status" className="flex items-center justify-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('practice.translating')}
        </p>
      )}
      {translated.error && (
        <p role="alert" className="text-center text-sm font-semibold text-rose-700 dark:text-rose-300">
          {translated.error}{' '}
          <button type="button" onClick={() => translated.choose(translated.language)} className="cursor-pointer underline">
            {t('example.retry')}
          </button>
        </p>
      )}
      {index !== undefined ? (
        <Task key={practice.turn} task={translated.tasks[index]} original={tasks[index]} isRepeat={practice.isRepeat} onPass={practice.pass} onRepeat={practice.repeatLater} />
      ) : (
        <StudyResult firstTry={practice.firstTry} total={tasks.length} saving={saving} best={lesson.stars} onDone={onDone} onBetter={onBetter} onAgain={practice.restart} />
      )}
    </PracticeWindow>
  );
};
