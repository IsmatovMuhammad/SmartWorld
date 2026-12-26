import React, { useEffect, useState } from 'react';
import { Turtle, Volume2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { pronounce } from '../../lib/pronunciation';
import { stopSpeaking } from '../../lib/voice';

const BUTTON =
  'inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-100 px-4 text-sm font-bold text-indigo-700 transition hover:bg-indigo-200 focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:bg-indigo-500/30';

/** Listen to a word or sentence, at the usual speed or slowly. */
export const SpeakButtons: React.FC<{ text: string; language: string }> = ({ text, language }) => {
  const { t } = useLanguage();
  const [noVoice, setNoVoice] = useState(false);
  useEffect(() => stopSpeaking, [text]);
  const say = (slow: boolean) => setNoVoice(!pronounce(text, language, slow));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => say(false)} className={BUTTON}>
          <Volume2 className="h-5 w-5" />
          {t('study.listen')}
        </button>
        <button type="button" onClick={() => say(true)} className={BUTTON}>
          <Turtle className="h-5 w-5" />
          {t('study.slowly')}
        </button>
      </div>
      {noVoice && (
        <p role="alert" className="text-center text-sm text-amber-700 dark:text-amber-300">
          {t('study.noVoice')}
        </p>
      )}
    </div>
  );
};
