import React, { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

/** The full-screen window of a practice: exit on the left, how much is done in the middle, the language on the right. */
export const PracticeWindow: React.FC<{
  label: string;
  /** Between the exit and the right side: how much is done. */
  middle: React.ReactNode;
  onClose: () => void;
  right?: React.ReactNode;
  children: React.ReactNode;
}> = ({ label, onClose, middle, right, children }) => {
  const { t } = useLanguage();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // The page behind must not scroll.
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-slate-50 dark:bg-[#070B1A]" role="dialog" aria-modal="true" aria-label={label}>
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-3 py-3 sm:px-6 dark:border-white/10 dark:bg-[#0B1130]">
        <button
          type="button"
          onClick={onClose}
          title="Esc"
          aria-label={t('practice.exit')}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-slate-100 px-3 text-sm font-bold text-slate-800 transition hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="max-sm:hidden">{t('practice.exit')}</span>
        </button>
        <div className="mx-auto min-w-0 max-w-3xl flex-1">{middle}</div>
        {right}
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-6 px-4 pt-6 pb-56 sm:pt-10">{children}</div>
      </main>
    </div>
  );
};
