import React from 'react';
import { cn } from '../../lib/format';
import { useLanguage } from '../../context/LanguageContext';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className }) => {
  const { t } = useLanguage();
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/25">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8" />
          <path d="M3.6 15h16.8" />
          <path d="M12 3a13.5 13.5 0 0 1 0 18" />
          <path d="M12 3a13.5 13.5 0 0 0 0 18" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            Smart<span className="text-indigo-600 dark:text-indigo-400">World</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">
            {t('brand.tagline')}
          </span>
        </div>
      )}
    </div>
  );
};
