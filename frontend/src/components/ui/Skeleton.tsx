import React from 'react';
import { cn } from '../../lib/format';

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse rounded-xl bg-slate-200/80 dark:bg-[#1A2142]/80', className)} />
);

export const PageSkeleton: React.FC = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-28 w-full rounded-2xl" />
      ))}
    </div>
    <Skeleton className="h-80 w-full rounded-2xl" />
  </div>
);
