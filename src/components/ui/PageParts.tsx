import React from 'react';
import { ErrorState } from './ErrorState';
import { PageSkeleton } from './Skeleton';

export const PageHeader: React.FC<{ title: string; description?: string; actions?: React.ReactNode }> = ({
  title,
  description,
  actions,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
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
> = ({ label, children, ...props }) => (
  <div className="space-y-1.5">
    <label className="block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
      {label}
    </label>
    <select
      {...props}
      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
    >
      {children}
    </select>
  </div>
);

export const FormTextarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }> = ({
  label,
  ...props
}) => (
  <div className="space-y-1.5">
    <label className="block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
      {label}
    </label>
    <textarea
      {...props}
      className="min-h-24 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
    />
  </div>
);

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

export const ProgressBar: React.FC<{ percent: number }> = ({ percent }) => (
  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
    <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
  </div>
);
