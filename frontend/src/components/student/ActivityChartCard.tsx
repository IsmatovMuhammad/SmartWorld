import React, { useEffect, useRef, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { Check, ChevronDown, TrendingDown, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { cn } from '../../lib/format';
import type { ActivityBucket, ActivityPeriod } from '../../types';
import { ErrorState } from '../ui/ErrorState';

const PERIODS: ActivityPeriod[] = ['week', 'month', 'year'];
const PERIOD_KEY = 'smartworld_activity_period';

type Point = ActivityBucket & { label: string; value: number | null };

/** Dropdown in the card header: Week / Month / Year. */
const PeriodSelect: React.FC<{ value: ActivityPeriod; onChange: (p: ActivityPeriod) => void }> = ({ value, onChange }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-[#232D52] dark:bg-[#1A2142] dark:text-white dark:hover:border-[#7C6CFF] dark:hover:bg-[#232D52]"
      >
        {t(`activity.period.${value}`)}
        <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute right-0 z-20 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-[#232D52] dark:bg-[#141C36]"
        >
          {PERIODS.map((p) => (
            <li key={p}>
              <button
                type="button"
                role="option"
                aria-selected={p === value}
                onClick={() => {
                  onChange(p);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition',
                  p === value
                    ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-[#2A2370] dark:text-[#B9B2FF]'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-[#8A93B5] dark:hover:bg-[#1A2142] dark:hover:text-white',
                )}
              >
                {t(`activity.period.${p}`)}
                {p === value && <Check className="h-4 w-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const ChartTooltip: React.FC<TooltipProps<number, string> & { titleOf: (b: Point) => string }> = ({ active, payload, titleOf }) => {
  const { t } = useLanguage();
  const point = payload?.[0]?.payload as Point | undefined;
  if (!active || !point || point.value == null) return null;
  const rows = [
    { label: t('activity.lessons'), value: point.lessons, color: 'bg-emerald-500' },
  ];
  return (
    <div className="min-w-44 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-xl dark:border-[#232D52] dark:bg-[#1A2142]">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{titleOf(point)}</p>
      <p className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
        {point.total} <span className="text-xs font-medium text-slate-500">{t('activity.actions')}</span>
      </p>
      <div className="mt-2 space-y-1">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className={cn('h-2 w-2 rounded-full', r.color)} />
              {r.label}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Student dashboard: learning activity for this week, month or year, from the server. */
export const ActivityChartCard: React.FC<{ className?: string }> = ({ className }) => {
  const { t, fmt } = useLanguage();
  const dark = useTheme().theme === 'dark';
  const [period, setPeriod] = useState<ActivityPeriod>(() => {
    const saved = localStorage.getItem(PERIOD_KEY);
    return saved === 'month' || saved === 'year' ? saved : 'week';
  });
  const state = useApi(() => studentApi.activity(period), [period]);

  const choose = (p: ActivityPeriod) => {
    setPeriod(p);
    localStorage.setItem(PERIOD_KEY, p);
  };

  const labelOf = (key: string) => {
    if (period === 'year') return fmt.monthYear(key).split(' ')[0];
    if (period === 'month') return String(Number(key.slice(8, 10)));
    return fmt.weekdayShort(key);
  };
  const titleOf = (b: Point) => (period === 'year' ? fmt.monthYear(b.key) : `${fmt.weekdayShort(b.key)}, ${fmt.date(b.key)}`);

  const data = state.data;
  const points: Point[] = (data?.buckets ?? []).map((b) => ({ ...b, label: labelOf(b.key), value: b.isPast ? b.total : null }));
  // The axis has four equal steps, so its top is rounded up to a multiple of four.
  const step = Math.ceil(Math.max(4, ...points.map((p) => p.value ?? 0)) / 4);
  const ticks = [0, 1, 2, 3, 4].map((n) => n * step);
  const change = data && data.previousTotal > 0 ? Math.round(((data.total - data.previousTotal) / data.previousTotal) * 100) : null;
  const grid = dark ? '#1e293b' : '#eef2f7';
  const tick = { fontSize: 12, fill: dark ? '#64748b' : '#94a3b8' };

  return (
    <div
      className={cn('relative flex flex-col rounded-2xl border border-slate-200/80 bg-white p-6 transition-colors sm:p-7 dark:border-[#232D52] dark:bg-[#141C36]', className)}
    >

      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t(`activity.title.${period}`)}</h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{data?.total ?? '—'}</span>
            <span className="text-slate-500 dark:text-slate-400">{t('activity.actions')}</span>
            {change != null && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold',
                  change >= 0
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
                )}
                title={t(`activity.vsPrevious.${period}`)}
              >
                {change >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                {change > 0 ? '+' : ''}{change}%
              </span>
            )}
            {data && <span className="text-xs text-slate-400">{t('activity.activeDays', { n: data.activeDays })}</span>}
          </div>
        </div>
        <PeriodSelect value={period} onChange={choose} />
      </div>

      <div className="relative mt-8 h-72 w-full">
        {state.error ? (
          <ErrorState message={state.error} onRetry={() => void state.reload()} />
        ) : (
          <div className={cn('h-full w-full transition-opacity', state.loading && 'opacity-50')}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 10, right: 20, left: -4, bottom: 8 }}>
                <defs>
                  <linearGradient id="activityAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={dark ? 0.35 : 0.28} />
                    <stop offset="60%" stopColor="#6366f1" stopOpacity={dark ? 0.12 : 0.08} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="activityAreaStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#818cf8" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={grid} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={tick}
                  axisLine={false}
                  tickLine={false}
                  dy={8}
                  interval={period === 'month' ? 'preserveStartEnd' : 0}
                  minTickGap={period === 'month' ? 12 : 0}
                />
                <YAxis allowDecimals={false} domain={[0, step * 4]} ticks={ticks} tick={tick} axisLine={false} tickLine={false} width={40} />
                <Tooltip
                  cursor={{ stroke: dark ? '#475569' : '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }}
                  content={<ChartTooltip titleOf={titleOf} />}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="url(#activityAreaStroke)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  fill="url(#activityAreaFill)"
                  connectNulls={false}
                  dot={period === 'month' ? false : { r: 4, fill: dark ? '#0f172a' : '#ffffff', stroke: '#818cf8', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#10b981', stroke: dark ? '#0f172a' : '#ffffff', strokeWidth: 3 }}
                  isAnimationActive
                  animationDuration={800}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
