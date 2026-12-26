import React from 'react';
import { ArrowDownLeft, BookOpen, History } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { cn } from '../../lib/format';
import type { BalanceMovement } from '../../types';

/** Where the student's money came from and which courses it was spent on. */
export const BalanceHistory: React.FC<{ movements: BalanceMovement[] }> = ({ movements }) => {
  const { t, fmt } = useLanguage();
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#232D52] dark:bg-[#141C36]">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('balanceHistory.title')}</h2>
      {movements.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <History className="h-4 w-4 shrink-0" />
          {t('balanceHistory.empty')}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100 dark:divide-[#232D52]">
          {movements.map((m) => {
            const spent = m.amount < 0;
            const Icon = spent ? BookOpen : ArrowDownLeft;
            return (
              <li key={m.id} className="flex items-center gap-4 py-3">
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    spent ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400',
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words text-slate-900 dark:text-white">
                    {!spent ? t('balanceHistory.came') : m.spentOn ? t('balanceHistory.course', { name: m.spentOn }) : t('balanceHistory.spent')}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{fmt.dateTime(m.date)}</p>
                </div>
                <span className={cn('shrink-0 font-bold tabular-nums', spent ? 'text-slate-700 dark:text-slate-200' : 'text-emerald-600 dark:text-emerald-400')}>
                  {spent ? '−' : '+'}{fmt.currency(Math.abs(m.amount))}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
