import React from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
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

/** Monthly revenue, expenses and profit, drawn like the student activity chart. */
export const FinanceChart: React.FC<{ data: MonthlyFinance[] }> = ({ data }) => {
  const { t, fmt } = useLanguage();
  const dark = useTheme().theme === 'dark';
  const rows: Row[] = data.map((d) => ({ ...d, label: fmt.monthYear(d.month) }));
  const grid = dark ? '#1e293b' : '#eef2f7';
  const tick = { fontSize: 12, fill: dark ? '#64748b' : '#94a3b8' };
  const single = rows.length === 1;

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
            <AreaChart data={rows} margin={{ top: 10, right: 8, left: 4, bottom: 0 }}>
              <defs>
                {SERIES.map((s) => (
                  <linearGradient key={s.key} id={`finance-fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity={dark ? 0.3 : 0.22} />
                    <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid stroke={grid} vertical={false} />
              <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} dy={8} padding={single ? { left: 40, right: 40 } : undefined} />
              <YAxis tick={tick} axisLine={false} tickLine={false} width={64} tickFormatter={(v: number) => fmt.number(v)} />
              <Tooltip
                cursor={{ stroke: dark ? '#475569' : '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }}
                content={<FinanceTooltip />}
              />
              {SERIES.map((s) => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={t(s.labelKey)}
                  stroke={s.color}
                  strokeWidth={3}
                  strokeLinecap="round"
                  fill={`url(#finance-fill-${s.key})`}
                  dot={{ r: 4, fill: dark ? '#0f172a' : '#ffffff', stroke: s.color, strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: s.color, stroke: dark ? '#0f172a' : '#ffffff', strokeWidth: 3 }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
