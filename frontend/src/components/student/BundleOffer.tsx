import React, { useState } from 'react';
import { Loader2, LockOpen, Tag, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { studentApi } from '../../lib/api';
import { apiErrorCode, extractApiError } from '../../lib/axios';
import type { BundleDeal } from '../../lib/coursePrice';
import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import { useApi } from '../../lib/useApi';

const BUTTON =
  'inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FFC83D] px-6 py-4 text-base font-bold text-slate-900 transition hover:bg-[#FFD666] focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none disabled:opacity-60 sm:w-auto';

/** Under the heading of a course with courses inside: all of them for one lower price, and the button that pays. */
export const BundleOffer: React.FC<{
  courseId: string;
  deal: BundleDeal;
  /** Loads the courses again: they were bought, or their price has changed. */
  onChanged: () => Promise<void>;
}> = ({ courseId, deal, onChanged }) => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const balance = useApi(() => studentApi.balance());
  const [paying, setPaying] = useState(false);

  const pay = async () => {
    setPaying(true);
    try {
      await studentApi.buyBundle(courseId, deal.price);
      toast(t('courseBundle.bought'), 'success');
      await onChanged();
    } catch (err) {
      toast(extractApiError(err), 'error');
      if (apiErrorCode(err) === 'course_price_changed') await onChanged();
      else void balance.reload();
    } finally {
      setPaying(false);
    }
  };

  const somoni = balance.data?.somoniBalance;
  const lacking = somoni === undefined ? 0 : deal.price - somoni;

  return (
    <section className={cn('mb-8 flex max-w-4xl flex-col gap-6 rounded-3xl p-6 sm:mb-10 sm:flex-row sm:items-center sm:justify-between sm:p-7', glassSurface)}>
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
          <Tag aria-hidden="true" className="h-4 w-4 shrink-0" />
          {t('courseBundle.save', { amount: fmt.currency(deal.usualPrice - deal.price) })}
        </p>
        <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">{t('courseBundle.title', { n: deal.count })}</h2>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
          <span className="text-3xl font-extrabold text-slate-900 dark:text-white">{fmt.currency(deal.price)}</span>
          <s className="text-lg text-slate-500 dark:text-[#9AA3C4]">{fmt.currency(deal.usualPrice)}</s>
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:max-w-xs sm:items-end sm:text-right">
        {!deal.isReady ? (
          <p className="text-sm font-semibold text-slate-600 dark:text-[#C3CAE6]">{t('courseBundle.soon')}</p>
        ) : lacking > 0 ? (
          <Link to="/student/payments" className={BUTTON}>
            <Wallet className="h-5 w-5 shrink-0" />
            {t('topUp.title')}
          </Link>
        ) : (
          <button type="button" onClick={() => void pay()} disabled={paying || somoni === undefined} className={BUTTON}>
            {paying ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : <LockOpen className="h-5 w-5 shrink-0" />}
            {t('courseBundle.buy', { price: fmt.currency(deal.price) })}
          </button>
        )}
        {deal.isReady && somoni !== undefined && (
          <p className="text-sm text-slate-600 dark:text-[#C3CAE6]">
            {t('courseUnlock.balance', { amount: fmt.currency(somoni) })}
            {lacking > 0 && <span className="block font-semibold text-rose-600 dark:text-rose-400">{t('courseUnlock.missing', { amount: fmt.currency(lacking) })}</span>}
          </p>
        )}
        {deal.isReady && balance.error && <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">{balance.error}</p>}
      </div>
    </section>
  );
};
