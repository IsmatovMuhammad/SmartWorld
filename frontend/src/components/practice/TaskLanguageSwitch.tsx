import React from 'react';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { TASK_LANGUAGES } from '../../lib/taskLanguages';
import type { ContentLanguage } from '../../types';
import { LanguageMenu } from './LanguageMenu';

/** TJ / RU / EN over a practice task: the language of its text and hint, not of the code. */
export const TaskLanguageSwitch: React.FC<{
  value: ContentLanguage;
  loading: boolean;
  error: string;
  onChange: (language: ContentLanguage) => void;
  /** One small menu instead of three buttons. */
  compact?: boolean;
}> = ({ value, loading, error, onChange, compact }) => {
  const { t } = useLanguage();
  if (compact)
    return (
      <div className="flex shrink-0 flex-col items-end text-right">
        <LanguageMenu value={value} loading={loading} label={t('practice.taskLanguage')} onChange={onChange} />
        {error && (
          <p role="alert" className="mt-1.5 max-w-52 text-xs text-rose-300">
            {error}{' '}
            <button type="button" onClick={() => onChange(value)} className="font-bold underline">
              {t('example.retry')}
            </button>
          </p>
        )}
      </div>
    );
  return (
    <div className="mb-3">
      <div className="flex items-center gap-2">
        <div role="group" aria-label={t('practice.taskLanguage')} title={t('practice.taskLanguage')} className="inline-flex rounded-lg bg-white/10 p-0.5">
          {TASK_LANGUAGES.map(([language, name]) => (
            <button
              key={language}
              type="button"
              aria-pressed={value === language}
              onClick={() => onChange(language)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-extrabold transition ${value === language ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              {name}
            </button>
          ))}
        </div>
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {t('practice.translating')}
          </span>
        )}
      </div>
      {error && <p role="alert" className="mt-1.5 text-xs text-rose-300">{error}</p>}
    </div>
  );
};
