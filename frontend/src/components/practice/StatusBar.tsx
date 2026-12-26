import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { languageLabel } from './CodeEditor';

/** The bottom line of the editor: the result, the place of the cursor and the language. */
export const StatusBar: React.FC<{ correct: boolean; problems: number; busy: boolean; cursor: { line: number; column: number }; language: string }> = ({ correct, problems, busy, cursor, language }) => {
  const { t } = useLanguage();
  return (
    <div className={`flex shrink-0 items-center gap-4 px-3 py-1 text-[11px] font-bold text-white transition-colors ${correct ? 'bg-emerald-700' : 'bg-indigo-600'}`}>
      {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {correct ? (
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {t('practice.correct')}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1">
          <AlertTriangle className="h-3.5 w-3.5" />
          {t('practice.ide.problems')}: {problems}
        </span>
      )}
      <span className="flex-1" />
      <span>{t('practice.ide.cursor', { line: cursor.line, col: cursor.column })}</span>
      <span className="max-sm:hidden">UTF-8</span>
      <span>{languageLabel(language)}</span>
    </div>
  );
};
