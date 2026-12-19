import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { LANGUAGES } from '../../i18n';
import type { LanguageCode } from '../../types';

/** EN / RU / TJ selector. The choice is saved and survives reload and login. */
export const LanguageSwitcher: React.FC<{ className?: string }> = ({ className }) => {
  const { language, setLanguage, t } = useLanguage();
  return (
    <div
      className={`flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 dark:border-slate-700 dark:bg-slate-800 ${className ?? ''}`}
    >
      <Globe className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        aria-label={t('shell.language')}
        title={t('shell.language')}
        className="cursor-pointer bg-transparent text-xs font-semibold text-slate-700 focus:outline-none dark:text-slate-200"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="dark:bg-slate-900">
            {l.short}
          </option>
        ))}
      </select>
    </div>
  );
};
