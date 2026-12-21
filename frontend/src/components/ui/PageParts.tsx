import React from 'react';
import { DEFAULT_COURSE_COLOR, withAlpha } from '../../lib/format';
import { ErrorState } from './ErrorState';
import { PageSkeleton } from './Skeleton';

export const PageHeader: React.FC<{ title: string; description?: string; actions?: React.ReactNode }> = ({
  title,
  description,
  actions,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="min-w-0">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
      {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/** Renders loading / error states for a useApi() result, then the children with the loaded data. */
export function AsyncView<T>({
  state,
  children,
}: {
  state: { data: T | null; loading: boolean; error: string | null; reload: () => Promise<void> };
  children: (data: T) => React.ReactNode;
}) {
  if (state.loading && state.data === null) return <PageSkeleton />;
  if (state.error) return <ErrorState message={state.error} onRetry={() => void state.reload()} />;
  if (state.data === null) return <PageSkeleton />;
  return <>{children(state.data)}</>;
}

export const FormSelect: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: React.ReactNode }
> = ({ label, children, id, ...props }) => {
  const selectId = id ?? `select-${label.replace(/\s+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={selectId} className="block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
        {label}
      </label>
      <select
        id={selectId}
        {...props}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100"
      >
        {children}
      </select>
    </div>
  );
};

export const FormTextarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }> = ({
  label,
  id,
  ...props
}) => {
  const areaId = id ?? `textarea-${label.replace(/\s+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={areaId} className="block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
        {label}
      </label>
      <textarea
        id={areaId}
        {...props}
        className="min-h-24 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100"
      />
    </div>
  );
};

export const Checkbox: React.FC<{ label: string; checked: boolean; onChange: (v: boolean) => void }> = ({
  label,
  checked,
  onChange,
}) => (
  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

/** Progress bar, optionally in the course's color. */
export const ProgressBar: React.FC<{ percent: number; color?: string | null }> = ({ percent, color }) => (
  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1A2142]">
    <div
      className="h-full rounded-full transition-all"
      style={{ width: `${Math.max(0, Math.min(100, percent))}%`, backgroundColor: color || DEFAULT_COURSE_COLOR }}
    />
  </div>
);

/** A badge tinted with the course color. */
export const CourseBadge: React.FC<{ color?: string | null; children: React.ReactNode; className?: string }> = ({
  color,
  children,
  className,
}) => {
  const c = color || DEFAULT_COURSE_COLOR;
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${className ?? ''}`}
      style={{ backgroundColor: withAlpha(c, 0.12), borderColor: withAlpha(c, 0.35), color: c }}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: c }} />
      <span className="truncate">{children}</span>
    </span>
  );
};
