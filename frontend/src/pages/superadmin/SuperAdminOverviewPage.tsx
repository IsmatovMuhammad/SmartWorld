import React, { useState } from 'react';
import { Building2, DollarSign, GraduationCap, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { superAdminApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { AsyncView, PageHeader } from '../../components/ui/PageParts';
import { FinanceChart } from '../../components/records/FinanceChart';
import type { BranchGroups } from '../../types';

/** Groups per branch: pick a branch to see its groups and courses; bars compare the branches. */
const BranchGroupsCard: React.FC<{ branches: BranchGroups[]; branchesCount: number; groupsCount: number; coursesCount: number; className?: string }> = ({ branches, branchesCount, groupsCount, coursesCount, className }) => {
  const { t } = useLanguage();
  const [pick, setPick] = useState('all');
  const keyOf = (b: BranchGroups) => b.branchId ?? 'none';
  const nameOf = (b: BranchGroups) => b.name ?? t('branch.none');
  const chosen = pick === 'all' ? null : branches.find((b) => keyOf(b) === pick) ?? null;
  const groups = chosen ? chosen.groupsCount : groupsCount;
  const courses = chosen ? chosen.coursesCount : coursesCount;
  const max = Math.max(1, ...branches.map((b) => b.groupsCount));
  const colors = ['#7C6CFF', '#10b981', '#38bdf8', '#f59e0b', '#f43f5e', '#a78bfa'];

  return (
    <Card className={`flex flex-col gap-5 ${className ?? ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('superadmin.overview.branchesGroups')}</h2>
          <p className="text-xs text-slate-500 dark:text-[#8A93B5]">{t('branch.all', { n: branchesCount })}</p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
          <Building2 className="h-5 w-5" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#0F1530]">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#8A93B5]">{t('stat.groups')}</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">{groups}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#0F1530]">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-[#8A93B5]">{t('stat.courses')}</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">{courses}</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => setPick('all')}
          className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors ${pick === 'all' ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-[#2A2370] dark:text-[#B9B2FF]' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-[#1A2142]'}`}
        >
          <span>{t('branch.allShort')}</span>
          <span>{groupsCount}</span>
        </button>
        {branches.map((b, i) => {
          const active = pick === keyOf(b);
          const color = b.branchId ? colors[i % colors.length] : '#64748b';
          return (
            <button
              key={keyOf(b)}
              type="button"
              onClick={() => setPick(keyOf(b))}
              className={`w-full cursor-pointer rounded-xl px-3 py-2 text-left transition-colors ${active ? 'bg-indigo-50 dark:bg-[#2A2370]' : 'hover:bg-slate-50 dark:hover:bg-[#1A2142]'}`}
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className={`flex min-w-0 items-center gap-2 ${active ? 'font-semibold text-indigo-700 dark:text-[#B9B2FF]' : 'text-slate-700 dark:text-slate-200'}`}>
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                  <span className="truncate">{nameOf(b)}</span>
                </span>
                <span className="shrink-0 text-xs text-slate-500 dark:text-[#8A93B5]">
                  <span className="font-bold text-slate-900 dark:text-white">{b.groupsCount}</span> {t('branch.groupsShort')}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-[#0F1530]">
                <div className="h-full rounded-full transition-all" style={{ width: `${(b.groupsCount / max) * 100}%`, backgroundColor: color }} />
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
};

export const SuperAdminOverviewPage: React.FC = () => {
  const { t, fmt } = useLanguage();
  const state = useApi(() => superAdminApi.overview());
  return (
    <div className="space-y-6">
      <PageHeader title={t('superadmin.overview.title')} description={t('superadmin.overview.subtitle')} />
      <AsyncView state={state}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard title={t('superadmin.overview.students')} value={fmt.number(d.studentsCount)} subtitle={t('superadmin.overview.staff', { teachers: d.teachersCount, admins: d.adminsCount })} icon={<GraduationCap className="h-5 w-5" />} />
              <StatCard title={t('finance.netProfit')} value={fmt.currency(d.finance.netProfit)} subtitle={t('superadmin.overview.profitHint', { revenue: fmt.currency(d.finance.totalRevenue), expenses: fmt.currency(d.finance.totalExpenses) })} icon={<TrendingUp className="h-5 w-5" />} accent="emerald" />
              <StatCard title={t('finance.debt')} value={fmt.currency(d.finance.outstandingDebt)} icon={<DollarSign className="h-5 w-5" />} accent="amber" />
            </div>
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8"><FinanceChart data={d.finance.monthly} /></div>
              <BranchGroupsCard className="lg:col-span-4" branches={(d.branches ?? []).filter((b) => b.branchId)} branchesCount={d.branchesCount} groupsCount={d.groupsCount} coursesCount={d.coursesCount} />
            </div>
          </>
        )}
      </AsyncView>
    </div>
  );
};
