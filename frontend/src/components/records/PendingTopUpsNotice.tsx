import React from 'react';
import { ArrowRight, Smartphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

/** Tells the admin that students wait for their money to be checked, and leads to the requests. */
export const PendingTopUpsNotice: React.FC<{ count: number }> = ({ count }) => {
  const { t } = useLanguage();
  if (count === 0) return null;
  return (
    <Link
      to="/admin/payments"
      className="flex items-center gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-slate-900 transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-white dark:hover:bg-amber-950/60"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-900">
        <Smartphone className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{t('topUp.waiting', { n: count })}</span>
        <span className="block text-sm text-slate-600 dark:text-slate-300">{t('topUp.waitingHint')}</span>
      </span>
      <ArrowRight className="h-5 w-5 shrink-0" />
    </Link>
  );
};
