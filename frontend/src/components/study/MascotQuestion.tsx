import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Mascot } from '../Mascot/Mascot';
import type { MascotState } from '../Mascot/mascotStates';
import type { Verdict } from './taskProps';

const MOOD: Record<'asking' | 'right' | 'wrong', MascotState> = { asking: 'idle', right: 'joy', wrong: 'sad' };

/** What to do, and the snow leopard who asks the question. It is glad about a right answer and sad about a wrong one. */
export const MascotQuestion: React.FC<{
  id: string;
  todo: string;
  text: string;
  verdict: Verdict;
  /** The student did not know it before, so it came again. */
  isRepeat: boolean;
}> = ({ id, todo, text, verdict, isRepeat }) => {
  const { t } = useLanguage();
  return (
    <div>
      {isRepeat && <p className="mb-2 text-sm font-extrabold text-amber-700 dark:text-amber-300">{t('study.repeat')}</p>}
      <p className="text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">{todo}</p>
      <div className="mt-5 flex items-center gap-4 sm:gap-5">
        <div className="shrink-0 max-sm:-ml-2" aria-hidden="true">
          <Mascot state={MOOD[verdict ?? 'asking']} size="clamp(84px, 22vw, 132px)" />
        </div>
        <div className="relative min-w-0 flex-1 rounded-2xl border-2 border-slate-200 bg-white p-4 sm:p-5 dark:border-[#2C3866] dark:bg-[#141C36]">
          {/* The corner of the bubble, turned to the leopard. */}
          <span
            aria-hidden="true"
            className="absolute top-1/2 -left-[9px] h-4 w-4 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-slate-200 bg-white dark:border-[#2C3866] dark:bg-[#141C36]"
          />
          <h2 id={id} dir="auto" className="text-lg leading-relaxed font-bold whitespace-pre-wrap break-words text-slate-900 dark:text-white">
            {text}
          </h2>
        </div>
      </div>
    </div>
  );
};
