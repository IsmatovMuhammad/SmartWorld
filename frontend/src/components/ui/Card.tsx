import React from 'react';
import { cn } from '../../lib/format';
import { glassSurface, useGlass } from '../../lib/glass';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  padding = 'md',
  className,
  children,
  ...props
}) => {
  const glass = useGlass();
  const padClass =
    padding === 'none'
      ? ''
      : padding === 'sm'
        ? 'p-4'
        : padding === 'lg'
          ? 'p-6 sm:p-7'
          : 'p-5';

  return (
    <div
      className={cn(
        'rounded-2xl transition-colors',
        glass ? glassSurface : 'border border-slate-200/80 bg-white shadow-xs dark:border-[#232D52] dark:bg-[#141C36]',
        padClass,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
};
