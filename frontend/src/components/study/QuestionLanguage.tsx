import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { TASK_LANGUAGES } from '../../lib/taskLanguages';
import type { ContentLanguage } from '../../types';

/** TJ / RU / EN in the header of a practice: the language of the questions and their answers. */
export const QuestionLanguage: React.FC<{
  value: ContentLanguage;
  onChange: (language: ContentLanguage) => void;
}> = ({ value, onChange }) => {
  const { t } = useLanguage();
  return (
    <div role="group" aria-label={t('practice.taskLanguage')} title={t('practice.taskLanguage')} className="inline-flex shrink-0 rounded-xl bg-slate-100 p-1 dark:bg-white/10">
      {TASK_LANGUAGES.map(([language, name]) => (
        <button
          key={language}
          type="button"
          aria-pressed={value === language}
          onClick={() => onChange(language)}
          className={`h-8 cursor-pointer rounded-lg px-2.5 text-xs font-extrabold transition focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none sm:px-3 ${
            value === language ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          {name}
        </button>
      ))}
    </div>
  );
};
