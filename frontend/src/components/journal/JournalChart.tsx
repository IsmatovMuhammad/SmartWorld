import React, { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { cn } from '../../lib/format';

export const SERIES_COLORS = ['#FF4757', '#F97316', '#3FAE8A', '#5B7FA6', '#FF9F1C', '#FF7F50', '#1FA190', '#F2C879', '#3C5A66', '#8FBC7A'];

export interface JournalSeries {
  key: string;
  name: string;
  color: string;
  /** Mark per week number; weeks without a mark are left out. */
  values: Record<number, number>;
  dashed?: boolean;
}

const mean = (xs: number[]) => (xs.length === 0 ? null : Math.round(xs.reduce((a, b) => a + b, 0) / xs.length));

const ChartTooltip: React.FC<TooltipProps<number, string> & { series: JournalSeries[] }> = ({ active, payload, label, series }) => {
  if (!active || !payload?.length) return null;
  const rows = payload
    .filter((p) => p.value != null)
    .map((p) => ({ name: series.find((s) => s.key === p.dataKey)?.name ?? String(p.dataKey), color: p.color ?? '#999', value: p.value as number }))
    .sort((a, b) => b.value - a.value);
  if (rows.length === 0) return null;
  return (
    <div className="min-w-40 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-xl dark:border-[#232D52] dark:bg-[#1A2142]">
      <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
              {r.name}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Smooth multi-line chart of weekly marks (0–100) with a trailing "Average" column and a clickable legend. */
export const JournalChart: React.FC<{ weeks: number; series: JournalSeries[]; height?: number }> = ({ weeks, series, height = 320 }) => {
  const { t } = useLanguage();
  const dark = useTheme().theme === 'dark';
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const data = useMemo(() => {
    const rows: Array<Record<string, number | string | null>> = [];
    for (let w = 1; w <= weeks; w++) {
      const row: Record<string, number | string | null> = { label: t('journal.week', { n: w }) };
      for (const s of series) row[s.key] = s.values[w] ?? null;
      rows.push(row);
    }
    const avg: Record<string, number | string | null> = { label: t('journal.average') };
    for (const s of series) avg[s.key] = mean(Object.values(s.values));
    rows.push(avg);
    return rows;
  }, [weeks, series, t]);

  const toggle = (key: string) =>
    setHidden((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const grid = dark ? 'rgba(255,255,255,0.28)' : 'rgba(100,116,139,0.35)';
  const tick = { fontSize: 12, fill: dark ? '#E2E8F0' : '#475569' };
  const hasMarks = series.some((s) => Object.keys(s.values).length > 0);

  return (
    <div>
      <div style={{ height }} className="relative w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 16, left: -14, bottom: 0 }}>
            <CartesianGrid stroke={grid} strokeDasharray="1 3" />
            <XAxis dataKey="label" tick={tick} axisLine={{ stroke: grid }} tickLine={false} dy={6} interval={0} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={tick} axisLine={{ stroke: grid }} tickLine={false} width={44} />
            <Tooltip cursor={{ stroke: grid, strokeDasharray: '4 4' }} content={<ChartTooltip series={series} />} />
            {series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.name}
                stroke={s.color}
                strokeWidth={3}
                strokeDasharray={s.dashed ? '6 5' : undefined}
                strokeLinecap="round"
                hide={hidden.has(s.key)}
                connectNulls
                dot={{ r: 4, fill: s.color, stroke: dark ? '#fff' : '#ffffff', strokeWidth: 1.5 }}
                activeDot={{ r: 6, fill: s.color, stroke: '#fff', strokeWidth: 2 }}
                isAnimationActive
                animationDuration={700}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
        {!hasMarks && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            {t('journal.chartEmpty')}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-x-1 gap-y-2">
        {series.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => toggle(s.key)}
            aria-pressed={!hidden.has(s.key)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-2 border-r border-slate-200/60 px-3 text-sm transition last:border-r-0 dark:border-[#232D52]',
              hidden.has(s.key) && 'opacity-40',
            )}
            style={{ color: s.color }}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            {s.name}
          </button>
        ))}
      </div>
    </div>
  );
};

/** Collapsible row used for the "Week N" list under the chart. */
export const WeekAccordion: React.FC<{
  title: React.ReactNode;
  aside?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  className?: string;
  children: React.ReactNode;
}> = ({ title, aside, open, onToggle, className, children }) => (
  <div className={cn('overflow-hidden rounded-2xl', className)}>
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex w-full cursor-pointer items-center justify-between gap-3 px-6 py-5 text-left"
    >
      <span className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
        {title}
        <svg viewBox="0 0 20 20" aria-hidden className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {aside}
    </button>
    <div className={cn('grid transition-[grid-template-rows] duration-300', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
      <div className="overflow-hidden">
        <div className="border-t border-slate-200/60 px-6 py-5 dark:border-[#232D52]">{children}</div>
      </div>
    </div>
  </div>
);
