import React from 'react';
import { BookOpen, Sparkles, Volume2, Wand2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { TranslationKey } from '../../i18n';
import type { AiCommand } from '../../lib/aiCommands';

const ORDERS: { label: TranslationKey; commands: AiCommand[]; icon: typeof Wand2; main?: boolean }[] = [
  { label: 'ai.quick.both', commands: ['lesson', 'practice'], icon: Wand2, main: true },
  { label: 'ai.batch.lesson', commands: ['lesson'], icon: BookOpen },
  { label: 'ai.batch.practice', commands: ['practice'], icon: Sparkles },
  { label: 'ai.batch.voice', commands: ['voice'], icon: Volume2 },
];

/** Admin, above the message box: the orders of the assistant as buttons, so nothing has to be typed. */
export const QuickOrders: React.FC<{ disabled: boolean; onOrder: (commands: AiCommand[]) => void }> = ({ disabled, onOrder }) => {
  const { t } = useLanguage();
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={t('ai.quick.title')}>
      {ORDERS.map(({ label, commands, icon: Icon, main }) => (
        <button
          key={label}
          type="button"
          disabled={disabled}
          onClick={() => onOrder(commands)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition disabled:opacity-50 ${
            main
              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
              : 'border border-slate-300 text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-200 dark:hover:text-indigo-300'
          }`}
        >
          <Icon className="h-4 w-4" />
          {t(label)}
        </button>
      ))}
    </div>
  );
};
