import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { DANGER, PRIMARY, SUCCESS } from '../practice/practiceButtons';
import { BottomBar } from './BottomBar';
import type { Verdict } from './taskProps';

/** "Check"; then whether it was right, the right answer and "Next". */
export const AnswerFooter: React.FC<{
  verdict: Verdict;
  canCheck: boolean;
  rightAnswer: string;
  hint: string;
  onCheck: () => void;
  onNext: () => void;
}> = ({ verdict, canCheck, rightAnswer, hint, onCheck, onNext }) => {
  const { t } = useLanguage();
  if (!verdict)
    return (
      <BottomBar>
        <button type="button" onClick={onCheck} disabled={!canCheck} className={`${PRIMARY} w-full sm:w-auto sm:min-w-44`}>
          {t('study.check')}
        </button>
      </BottomBar>
    );
  const right = verdict === 'right';
  const Icon = right ? CheckCircle2 : XCircle;
  return (
    <BottomBar verdict={verdict}>
      <div role="status" className="flex min-w-0 flex-1 basis-64 items-start gap-3">
        <Icon className="h-8 w-8 shrink-0" />
        <div className="min-w-0 space-y-1 break-words">
          <p className="text-lg font-extrabold">{t(right ? 'study.right' : 'study.wrong')}</p>
          {!right && (
            <p dir="auto" className="font-bold">
              {rightAnswer}
            </p>
          )}
          {!right && hint && <p className="text-sm">{hint}</p>}
        </div>
      </div>
      <button type="button" onClick={onNext} autoFocus className={`${right ? SUCCESS : DANGER} w-full sm:w-auto sm:min-w-44`}>
        {t('study.next')}
      </button>
    </BottomBar>
  );
};
