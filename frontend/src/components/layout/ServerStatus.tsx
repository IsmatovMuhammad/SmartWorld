import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { healthApi } from '../../lib/axios';
import { cn } from '../../lib/format';

/** A small dot in the menu that says whether the backend answers. */
export const ServerStatus: React.FC = () => {
  const { t } = useLanguage();
  /** null while the answer has not come yet. */
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    const show = (value: boolean) => {
      if (mounted) setOnline(value);
    };
    healthApi.check().then(
      () => show(true),
      () => show(false),
    );
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="mb-2 flex items-center gap-2 px-2 text-[11px] text-slate-500 dark:text-slate-400">
      <span className={cn('h-2 w-2 rounded-full', online === null ? 'bg-slate-400' : online ? 'bg-emerald-500' : 'bg-amber-500')} />
      <span>{online === null ? t('shell.apiChecking') : online ? t('shell.apiOnline') : t('shell.apiOffline')}</span>
    </div>
  );
};
