import React from 'react';
import { Check, Loader2, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { starsFor } from '../../lib/stars';
import { Mascot } from '../Mascot/Mascot';
import { PLAIN, SUCCESS } from '../practice/practiceButtons';
import { StarRow } from './StarRow';
import { useBetterStars } from './useBetterStars';

/** The end of a practice: one to three stars by how many tasks were right at the first try. */
export const StudyResult: React.FC<{
  firstTry: number;
  total: number;
  saving: boolean;
  /** The stars the lesson already has. */
  best: number;
  onDone?: (stars: number) => void;
  onBetter?: (stars: number) => void;
  onAgain: () => void;
}> = ({ firstTry, total, saving, best, onDone, onBetter, onAgain }) => {
  const { t } = useLanguage();
  const stars = starsFor(total ? firstTry / total : 1);
  useBetterStars(stars, best, onBetter);
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 text-center sm:p-10 dark:border-[#232D52] dark:bg-[#141C36]">
      <div className="mb-3 flex justify-center">
        <Mascot state="victory" size={170} />
      </div>
      <StarRow stars={stars} size="lg" />
      <h2 className="mt-5 text-2xl font-extrabold text-slate-900 dark:text-white">{t('study.finished')}</h2>
      <p className="mt-2 text-base text-slate-600 dark:text-[#C3CAE6]">{t('study.firstTry', { n: firstTry, total })}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onAgain} className={PLAIN}>
          <RotateCcw className="h-5 w-5" />
          {t('study.again')}
        </button>
        {onDone && (
          <button type="button" onClick={() => onDone(stars)} disabled={saving} className={SUCCESS}>
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" strokeWidth={3} />}
            {t('lessonCourses.markDone')}
          </button>
        )}
      </div>
    </section>
  );
};
