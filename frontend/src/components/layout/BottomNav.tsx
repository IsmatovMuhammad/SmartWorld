import React from 'react';
import { NavLink } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { cn } from '../../lib/format';
import type { TranslationKey } from '../../i18n';

export interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: React.ReactNode;
  /** One of the main pages: also shown in the bottom bar of phones. */
  inBottomNav?: boolean;
}

/** The main pages as a bar at the bottom of phones and tablets, where the thumb reaches them. */
export const BottomNav: React.FC<{ items: NavItem[] }> = ({ items }) => {
  const { t } = useLanguage();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t border-slate-200/80 bg-white/95 backdrop-blur-md lg:hidden dark:border-[#232D52] dark:bg-[#121A33]/95"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              'group flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold transition-colors',
              isActive ? 'text-indigo-700 dark:text-[#B9B2FF]' : 'text-slate-500 dark:text-[#8A93B5]',
            )
          }
        >
          {/* NavLink sets aria-current="page" on the open page; the icon gets its background from it. */}
          <span className="flex h-7 w-14 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-indigo-100 dark:group-aria-[current=page]:bg-[#2A2370]">
            {item.icon}
          </span>
          <span className="max-w-full truncate">{t(item.labelKey)}</span>
        </NavLink>
      ))}
    </nav>
  );
};
