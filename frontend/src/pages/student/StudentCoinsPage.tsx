import React, { useState } from 'react';
import { Coins, CreditCard, PiggyBank, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { studentApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { useApi } from '../../lib/useApi';
import type { CoinTransaction } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { PaymentsTable } from '../../components/records/RecordTables';

export const StudentCoinsPage: React.FC = () => {
  const { refreshProfile } = useAuth();
  const { t, tx, fmt } = useLanguage();
  const { toast } = useToast();
  const state = useApi(() => studentApi.coins());
  const wallet = useApi(() => studentApi.wallet());
  const payments = useApi(() => studentApi.payments());
  const [confirming, setConfirming] = useState(false);
  const [converting, setConverting] = useState(false);

  // Descriptions are built from structured data so they appear in the current language.
  const describe = (c: CoinTransaction) =>
    c.type === 'ExerciseCompletion'
      ? c.referenceTitle
        ? t('coins.exercisePassed', { title: c.referenceTitle })
        : t('coins.exercisePassedDeleted')
      : tx(`enum.coin.${c.type}`);
  const columns: Column<CoinTransaction>[] = [
    { key: 'date', header: t('col.date'), render: (c) => fmt.dateTime(c.createdAt) },
    { key: 'desc', header: t('col.description'), render: describe },
    { key: 'amount', header: t('col.amount'), render: (c) => <span className={c.amount >= 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>{c.amount >= 0 ? `+${c.amount}` : c.amount}</span> },
    { key: 'balance', header: t('col.balance'), render: (c) => fmt.number(c.balanceAfter) },
  ];

  const convert = async () => {
    setConverting(true);
    try {
      wallet.setData(await studentApi.convertCoins());
      toast(t('student.wallet.converted'), 'success');
      setConfirming(false);
      await Promise.all([state.reload(), payments.reload(), refreshProfile()]);
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setConverting(false);
    }
  };

  const w = wallet.data;
  return (
    <div className="space-y-6">
      <PageHeader
        title={t('student.coins.title')}
        description={t('student.coins.subtitle')}
        actions={
          w && w.coins > 0 ? (
            <Button leftIcon={<Coins className="h-4 w-4" />} onClick={() => setConfirming(true)}>{t('student.wallet.convert')}</Button>
          ) : undefined
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title={t('student.coins.balance')} value={fmt.number(w?.coins ?? 0)} icon={<Coins className="h-5 w-5" />} accent="amber" />
        <StatCard
          title={t('student.wallet.value')}
          value={fmt.currency(w?.somoniValue ?? 0)}
          icon={<Wallet className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard title={t('student.wallet.debt')} value={fmt.currency(w?.totalDebt ?? 0)} icon={<CreditCard className="h-5 w-5" />} accent={(w?.totalDebt ?? 0) > 0 ? 'rose' : 'emerald'} />
        <StatCard title={t('student.wallet.balance')} value={fmt.currency(w?.somoniBalance ?? 0)} icon={<PiggyBank className="h-5 w-5" />} accent="emerald" />
      </div>
      {w && <p className="text-xs text-slate-500 dark:text-slate-400">{t('student.wallet.rate', { amount: fmt.currency(w.somoniPerCoin) })}</p>}

      <section className="space-y-3">
        <h2 className="text-base font-semibold">{t('student.payments.title')}</h2>
        <AsyncView state={payments}>
          {(list) => (
            <PaymentsTable
              data={list}
              showStudent={false}
              empty={{ icon: <CreditCard className="h-6 w-6" />, title: t('empty.myPayments.title'), description: t('empty.myPayments.desc') }}
            />
          )}
        </AsyncView>
      </section>

      <AsyncView state={state}>
        {(list) => (
          <DataTable
            data={list}
            columns={columns}
            keyExtractor={(c) => c.id}
            empty={{ icon: <Coins className="h-6 w-6" />, title: t('empty.coins.title'), description: t('empty.coins.desc') }}
          />
        )}
      </AsyncView>

      <ConfirmDialog
        open={confirming}
        danger={false}
        title={t('student.wallet.convert')}
        message={t('student.wallet.convertConfirm', { n: w?.coins ?? 0, amount: fmt.currency(w?.somoniValue ?? 0) })}
        confirmLabel={t('common.confirm')}
        isLoading={converting}
        onConfirm={convert}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
};
