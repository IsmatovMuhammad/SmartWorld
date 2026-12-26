import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { isRight, shownAnswer } from '../../lib/questions';
import { AnswerFooter } from './AnswerFooter';
import { ChoiceOptions } from './ChoiceOptions';
import { MascotQuestion } from './MascotQuestion';
import type { StudyTaskProps, Verdict } from './taskProps';

/** A question with four answers. The student sees at once if the chosen one is right. */
export const ChoiceQuestion: React.FC<StudyTaskProps> = ({ task, original, isRepeat, onPass, onRepeat }) => {
  const { t } = useLanguage();
  const [answer, setAnswer] = useState('');
  const [verdict, setVerdict] = useState<Verdict>(null);
  return (
    <>
      <MascotQuestion id="study-question" todo={t('study.choose')} text={task.prompt} verdict={verdict} isRepeat={isRepeat} />
      <ChoiceOptions task={task} original={original} name="study-choice" labelledBy="study-question" answer={answer} locked={verdict !== null} onAnswer={setAnswer} />
      <AnswerFooter
        verdict={verdict}
        canCheck={answer !== ''}
        rightAnswer={shownAnswer(task, original, original.solution)}
        hint={task.hint}
        onCheck={() => setVerdict(isRight(task, answer, original) ? 'right' : 'wrong')}
        onNext={verdict === 'right' ? onPass : onRepeat}
      />
    </>
  );
};
