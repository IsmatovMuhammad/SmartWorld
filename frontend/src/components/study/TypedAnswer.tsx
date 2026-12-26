import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { isTypedRight } from '../../lib/questions';
import { modelAnswer } from '../../lib/studyTasks';
import { AnswerFooter } from './AnswerFooter';
import { MascotQuestion } from './MascotQuestion';
import type { StudyTaskProps, Verdict } from './taskProps';

/** A question with a typed answer: a result, a term, a missing word. */
export const TypedAnswer: React.FC<StudyTaskProps> = ({ task, isRepeat, onPass, onRepeat }) => {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  const [verdict, setVerdict] = useState<Verdict>(null);
  const check = () => setVerdict(isTypedRight(task, text) ? 'right' : 'wrong');
  return (
    <>
      <MascotQuestion id="study-question" todo={t('study.type')} text={task.prompt} verdict={verdict} isRepeat={isRepeat} />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || !text.trim() || verdict) return;
          // Otherwise the same key press would also press "Next", which gets the focus.
          e.preventDefault();
          check();
        }}
        readOnly={verdict !== null}
        dir="auto"
        autoComplete="off"
        spellCheck={false}
        aria-labelledby="study-question"
        placeholder={t('practice.answerPlaceholder')}
        className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3.5 text-base text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2C3866] dark:bg-[#0B1128] dark:text-white"
      />
      <AnswerFooter
        verdict={verdict}
        canCheck={text.trim() !== ''}
        rightAnswer={modelAnswer(task)}
        hint={task.hint}
        onCheck={check}
        onNext={verdict === 'right' ? onPass : onRepeat}
      />
    </>
  );
};
