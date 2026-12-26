import React from 'react';
import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { InstalledLanguages } from '../../lib/useInstalledLanguages';

/** Admin, before the AI writes tasks: the server cannot run programs, so a C# lecture would get only questions. */
export const CodeRunnerWarning: React.FC<{ runner: InstalledLanguages }> = ({ runner }) => {
  const { t } = useLanguage();
  if (!runner.problem) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-500/40 dark:bg-amber-500/10">
      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
      <p className="min-w-52 flex-1 text-xs font-bold leading-relaxed text-amber-900 dark:text-amber-100">{t(`codeRunner.${runner.problem}`)}</p>
      <button
        type="button"
        onClick={() => void runner.check()}
        disabled={runner.checking}
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 px-3 py-1.5 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 dark:text-amber-100 dark:hover:bg-amber-500/20"
      >
        {runner.checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
        {t('codeRunner.check')}
      </button>
    </div>
  );
};
