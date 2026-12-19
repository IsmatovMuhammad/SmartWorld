import React from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LineChart } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { MonthlyFinance } from '../../types';
import { Card } from '../ui/Card';

export const FinanceChart: React.FC<{ data: MonthlyFinance[] }> = ({ data }) => {
  const { t, fmt } = useLanguage();
  const rows = data.map((d) => ({ ...d, label: fmt.monthYear(d.month) }));
  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">{t('finance.chartTitle')}</h2>
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
          <LineChart className="h-6 w-6 text-slate-400" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{t('empty.finance.title')}</p>
          <p className="text-xs text-slate-500">{t('empty.finance.desc')}</p>
        </div>
      ) : (
        <div className="h-68 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" stroke="#94a3b8" tick={{ fontSize: 12 }} />
              <YAxis stroke="#94a3b8" tick={{ fontSize: 12 }} tickFormatter={(v: number) => fmt.number(v)} />
              <Tooltip formatter={(v: number) => fmt.currency(v)} />
              <Area type="monotone" dataKey="revenue" name={t('finance.revenue')} stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.14} />
              <Area type="monotone" dataKey="expenses" name={t('finance.expenses')} stroke="#e11d48" fill="#e11d48" fillOpacity={0.1} />
              <Area type="monotone" dataKey="profit" name={t('finance.netProfit')} stroke="#10b981" fill="#10b981" fillOpacity={0.12} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
};
