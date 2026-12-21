import React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../../lib/format';
import { glassSurface, useGlass } from '../../lib/glass';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, actionLabel, onAction, actionIcon }) => {
  const glass = useGlass();
  return (
  <div className={cn('flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center', glass ? glassSurface : 'border border-dashed border-slate-200 bg-slate-50/50 dark:border-[#232D52] dark:bg-[#1A2142]/40')}>
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-300">
      {icon ?? <Inbox className="h-6 w-6" />}
    </div>
    <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
    {description && <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{description}</p>}
    {actionLabel && onAction && (
      <Button className="mt-4" size="sm" onClick={onAction} leftIcon={actionIcon}>
        {actionLabel}
      </Button>
    )}
  </div>
  );
};
