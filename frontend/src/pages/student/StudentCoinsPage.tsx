import React from 'react';
import { Coins } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import type { CoinTransaction } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

export const StudentCoinsPage: React.FC = () => {
  const { user } = useAuth();
  const { t, tx, fmt } = useLanguage();
  const state = useApi(() => studentApi.coins());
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
  return (
    <div className="space-y-6">
      <PageHeader title={t('student.coins.title')} description={t('student.coins.subtitle')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard title={t('student.coins.balance')} value={fmt.number(user?.totalCoins ?? 0)} icon={<Coins className="h-5 w-5" />} accent="amber" />
      </div>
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
    </div>
  );
};
