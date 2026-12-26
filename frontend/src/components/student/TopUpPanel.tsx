import React, { useState } from 'react';
import { Copy, Send } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { studentApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import { TopUpStatusBadge } from '../records/TopUpStatusBadge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { AsyncView } from '../ui/PageParts';

const MAX_AMOUNT = 10_000;

/** Topping up the balance: where to send the money in Alif, the form with the operation number, and the earlier requests. */
export const TopUpPanel: React.FC = () => {
  const { t, fmt } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => studentApi.topUps());
  const [amount, setAmount] = useState('');
  const [number, setNumber] = useState('');
  const [sending, setSending] = useState(false);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(t('topUp.copied'), 'success');
    } catch {
      toast(t('topUp.copyFailed'), 'error');
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      state.setData(await studentApi.createTopUp({ amount: Number(amount), transactionNumber: number }));
      setAmount('');
      setNumber('');
      toast(t('topUp.sent'), 'success', t('topUp.sentHint'));
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#232D52] dark:bg-[#141C36]">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('topUp.title')}</h2>
      <AsyncView state={state}>
        {(page) => (
          <>
            {page.alifNumber ? (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl bg-emerald-50 p-4 dark:bg-emerald-950/40">
                  <p className="text-sm text-slate-700 dark:text-slate-300">{t('topUp.step1')}</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">{page.alifNumber}</p>
                    <Button type="button" size="sm" variant="outline" leftIcon={<Copy className="h-3.5 w-3.5" />} onClick={() => void copy(page.alifNumber)}>
                      {t('topUp.copy')}
                    </Button>
                  </div>
                </div>
                <form onSubmit={submit} className="space-y-3">
                  <p className="text-sm text-slate-700 dark:text-slate-300">{t('topUp.step2')}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input id="topup-amount" label={`${t('payments.amount')} (${t('currency.somoni')})`} type="number" inputMode="decimal" min={0.01} max={MAX_AMOUNT} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
                    <Input id="topup-number" label={t('topUp.number')} required minLength={4} maxLength={40} autoComplete="off" value={number} onChange={(e) => setNumber(e.target.value)} />
                  </div>
                  <Button type="submit" isLoading={sending} leftIcon={<Send className="h-4 w-4" />}>
                    {t('topUp.send')}
                  </Button>
                </form>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">{t('err.topup_closed')}</p>
            )}

            {page.requests.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">{t('topUp.mine')}</h3>
                <ul className="divide-y divide-slate-100 dark:divide-[#232D52]">
                  {page.requests.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                      <div className="min-w-0">
                        {/* After the check, the amount that really came; until then, the one the student typed. */}
                        <p className="font-semibold text-slate-900 dark:text-white">{fmt.currency(r.receivedAmount ?? r.claimedAmount)}</p>
                        <p className="text-xs break-all text-slate-500 dark:text-slate-400">
                          {fmt.dateTime(r.createdAt)} · {r.transactionNumber}
                        </p>
                        {r.rejectReason && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{r.rejectReason}</p>}
                      </div>
                      <TopUpStatusBadge status={r.status} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </AsyncView>
    </section>
  );
};
