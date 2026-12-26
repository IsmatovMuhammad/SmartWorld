import React, { useState } from 'react';
import { Check, Eye, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { PLAIN, PRIMARY, SUCCESS } from '../practice/practiceButtons';
import { BottomBar } from './BottomBar';
import { SpeakButtons } from './SpeakButtons';
import type { StudyTaskProps } from './taskProps';

/** A card: the student sees and hears the word, remembers the translation, turns the card and says honestly if they knew it. */
export const WordCard: React.FC<StudyTaskProps> = ({ task, onPass, onRepeat }) => {
  const { t } = useLanguage();
  const [turned, setTurned] = useState(false);
  return (
    <div className="space-y-6">
      <section className="flex min-h-72 flex-col items-center justify-center gap-5 rounded-3xl border border-slate-200 bg-white p-6 text-center sm:p-10 dark:border-[#232D52] dark:bg-[#141C36]">
        <h2 dir="auto" lang={task.codeLanguage} className="max-w-full text-4xl font-extrabold break-words text-slate-900 dark:text-white">
          {task.prompt}
        </h2>
        <SpeakButtons text={task.prompt} language={task.codeLanguage} />
        <div aria-live="polite" className="max-w-full space-y-2 break-words">
          {turned ? (
            <>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{task.solution.split('\n').filter(Boolean).join(', ')}</p>
              {task.hint && (
                <p dir="auto" className="text-base text-slate-600 dark:text-[#C3CAE6]">
                  {task.hint}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-600 dark:text-[#C3CAE6]">{t('study.remember')}</p>
          )}
        </div>
      </section>
      <BottomBar>
        {turned ? (
          <>
            <button type="button" onClick={onRepeat} className={`${PLAIN} max-sm:flex-1 max-sm:px-3`}>
              <RotateCcw className="h-5 w-5" />
              {t('study.didNotKnow')}
            </button>
            <button type="button" onClick={onPass} className={`${SUCCESS} max-sm:flex-1 max-sm:px-3`}>
              <Check className="h-5 w-5" strokeWidth={3} />
              {t('study.knew')}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setTurned(true)} className={`${PRIMARY} max-sm:w-full`}>
            <Eye className="h-5 w-5" />
            {t('study.turn')}
          </button>
        )}
      </BottomBar>
    </div>
  );
};
