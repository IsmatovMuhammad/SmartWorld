import React from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MonthlyFinance } from '../../types';
import { Card } from '../ui/Card';

export const FinanceChart: React.FC<{ data: MonthlyFinance[]; title?: string }> = ({ data, title = 'Revenue & Expenses by month' }) => (
  <Card>
    <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
    {data.length === 0 ? (
      <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-800">
        No data yet — no payments or expenses have been recorded.
      </p>
    ) : (
      <div className="h-68 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="month" stroke="#94a3b8" tick={{ fontSize: 12 }} />
            <YAxis stroke="#94a3b8" tick={{ fontSize: 12 }} />
            <Tooltip />
            <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.14} />
            <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#e11d48" fill="#e11d48" fillOpacity={0.1} />
            <Area type="monotone" dataKey="profit" name="Net profit" stroke="#10b981" fill="#10b981" fillOpacity={0.12} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    )}
  </Card>
);
