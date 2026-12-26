import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { LineChart } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import type { MonthlyFinance } from '../../types';

type Row = MonthlyFinance & { label: string };

const SERIES = [
  { key: 'revenue', labelKey: 'finance.revenue', color: '#818cf8' },
  { key: 'expenses', labelKey: 'finance.expenses', color: '#f43f5e' },
  { key: 'profit', labelKey: 'finance.netProfit', color: '#10b981' },
] as const;

const FinanceTooltip: React.FC<TooltipProps<number, string>> = ({ active, payload }) => {
  const { t, fmt } = useLanguage();
  const row = payload?.[0]?.payload as Row | undefined;
  if (!active || !row) return null;
  return (
    <div className="min-w-52 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-xl dark:border-[#232D52] dark:bg-[#1A2142]">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{row.label}</p>
      <div className="mt-2 space-y-1.5">
        {SERIES.map((s) => (
          <div key={s.key} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              {t(s.labelKey)}
            </span>
            <span className={`font-semibold ${s.key === 'profit' && row.profit < 0 ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
              {fmt.currency(row[s.key])}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Revenue, expenses and profit of each month as three bars side by side. */
export const FinanceChart: React.FC<{ data: MonthlyFinance[] }> = ({ data }) => {
  const { t, fmt } = useLanguage();
  const dark = useTheme().theme === 'dark';
  const rows: Row[] = data.map((d) => ({ ...d, label: fmt.monthYear(d.month) }));
  const grid = dark ? '#1e293b' : '#eef2f7';
  const tick = { fontSize: 12, fill: dark ? '#64748b' : '#94a3b8' };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 transition-colors dark:border-[#232D52] dark:bg-[#141C36]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('finance.chartTitle')}</h2>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5 text-slate-500 dark:text-[#8A93B5]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              {t(s.labelKey)}
            </span>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-[#232D52]">
          <LineChart className="h-6 w-6 text-slate-400" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{t('empty.finance.title')}</p>
          <p className="text-xs text-slate-500">{t('empty.finance.desc')}</p>
        </div>
      ) : (
        <div className="h-68 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 10, right: 8, left: 4, bottom: 0 }} barGap={4} barCategoryGap="25%">
              <CartesianGrid stroke={grid} vertical={false} />
              <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} dy={8} />
              <YAxis tick={tick} axisLine={false} tickLine={false} width={64} tickFormatter={(v: number) => fmt.number(v)} />
              <Tooltip
                cursor={{ fill: dark ? '#1e293b' : '#f1f5f9' }}
                content={<FinanceTooltip />}
              />
              {SERIES.map((s) => (
                <Bar key={s.key} dataKey={s.key} name={t(s.labelKey)} fill={s.color} radius={[6, 6, 0, 0]} maxBarSize={40} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
