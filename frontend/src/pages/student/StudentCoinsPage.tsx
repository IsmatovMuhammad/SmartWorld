import React from 'react';
import { Coins } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { formatDate } from '../../lib/format';
import type { CoinTransaction } from '../../types';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';

const columns: Column<CoinTransaction>[] = [
  { key: 'date', header: 'Date', render: (c) => formatDate(c.createdAt) },
  { key: 'desc', header: 'Description', render: (c) => c.description },
  { key: 'amount', header: 'Amount', render: (c) => <span className={c.amount >= 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>{c.amount >= 0 ? `+${c.amount}` : c.amount}</span> },
  { key: 'balance', header: 'Balance', render: (c) => c.balanceAfter },
];

export const StudentCoinsPage: React.FC = () => {
  const { user } = useAuth();
  const state = useApi(() => studentApi.coins());
  return (
    <div className="space-y-6">
      <PageHeader title="Coins & Rewards" description="You receive 1 coin the first time you pass an exercise (70% or more)." />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard title="Coin balance" value={user?.totalCoins ?? 0} icon={<Coins className="h-5 w-5" />} accent="amber" />
      </div>
      <AsyncView state={state}>
        {(list) => <DataTable data={list} columns={columns} keyExtractor={(c) => c.id} emptyTitle="No data yet" emptyDescription="No coin transactions yet." />}
      </AsyncView>
    </div>
  );
};
