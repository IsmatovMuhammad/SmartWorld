import React from 'react';
import type { Verdict } from './taskProps';

const TONE = {
  plain: 'border-slate-200 bg-white dark:border-white/10 dark:bg-[#0B1130]',
  right: 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-500/40 dark:bg-[#0E3330] dark:text-emerald-200',
  wrong: 'border-rose-300 bg-rose-100 text-rose-900 dark:border-rose-500/40 dark:bg-[#3A1830] dark:text-rose-200',
};

/** The bar at the bottom of a practice, always in sight. After checking it turns green or red. */
export const BottomBar: React.FC<{ verdict?: Verdict; children: React.ReactNode }> = ({ verdict = null, children }) => (
  <div className={`fixed inset-x-0 bottom-0 z-10 border-t-2 pb-[env(safe-area-inset-bottom)] transition-colors ${TONE[verdict ?? 'plain']}`}>
    <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-end gap-3 px-4 py-4">{children}</div>
  </div>
);
