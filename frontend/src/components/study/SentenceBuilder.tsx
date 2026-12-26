import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { isSentenceRight, modelAnswer, sentenceTiles } from '../../lib/studyTasks';
import { pronounce } from '../../lib/pronunciation';
import { AnswerFooter } from './AnswerFooter';
import { MascotQuestion } from './MascotQuestion';
import { SpeakButtons } from './SpeakButtons';
import type { StudyTaskProps, Verdict } from './taskProps';

const TILE =
  'rounded-xl border-2 border-b-4 border-slate-200 bg-white px-4 py-2.5 text-base font-bold text-slate-800 transition hover:border-indigo-300 focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none dark:border-[#2C3866] dark:bg-[#1B2547] dark:text-white dark:hover:border-indigo-400';

/** The student translates a sentence by pressing its words in the right order; a pressed word in the answer goes back. */
export const SentenceBuilder: React.FC<StudyTaskProps> = ({ task, isRepeat, onPass, onRepeat }) => {
  const { t } = useLanguage();
  const [tiles] = useState(() => sentenceTiles(task));
  /** Places in tiles, not the words themselves: a sentence may have the same word twice. */
  const [picked, setPicked] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<Verdict>(null);

  const check = () => {
    setVerdict(
      isSentenceRight(
        task,
        picked.map((i) => tiles[i]),
      )
        ? 'right'
        : 'wrong',
    );
    // Without a language (in a cluster) nothing is read aloud.
    if (task.codeLanguage) pronounce(modelAnswer(task), task.codeLanguage);
  };

  return (
    <div className="space-y-6">
      <MascotQuestion id="study-question" todo={t('study.build')} text={task.prompt} verdict={verdict} isRepeat={isRepeat} />
      <div>
        <div
          dir="auto"
          role="group"
          aria-label={t('study.yourSentence')}
          className="flex min-h-20 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-3 dark:border-[#2C3866]"
        >
          {picked.map((i) => (
            <button key={i} type="button" disabled={verdict !== null} onClick={() => setPicked((p) => p.filter((x) => x !== i))} className={TILE}>
              {tiles[i]}
            </button>
          ))}
        </div>
        <div dir="auto" role="group" aria-label={t('study.words')} className="mt-5 flex flex-wrap justify-center gap-2">
          {tiles.map((word, i) => (
            <button key={i} type="button" disabled={verdict !== null || picked.includes(i)} onClick={() => setPicked((p) => [...p, i])} className={`${TILE} disabled:opacity-25`}>
              {word}
            </button>
          ))}
        </div>
      </div>
      {verdict && task.codeLanguage && <SpeakButtons text={modelAnswer(task)} language={task.codeLanguage} />}
      <AnswerFooter
        verdict={verdict}
        canCheck={picked.length > 0}
        rightAnswer={modelAnswer(task)}
        hint={task.hint}
        onCheck={check}
        onNext={verdict === 'right' ? onPass : onRepeat}
      />
    </div>
  );
};
