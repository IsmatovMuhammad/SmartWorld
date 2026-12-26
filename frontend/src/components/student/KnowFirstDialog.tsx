import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { countForm } from '../../lib/countForm';
import type { IncludedCourse } from '../../types';
import { Modal } from '../ui/Modal';

const BUTTON =
  'flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-bold transition focus-visible:ring-4 focus-visible:ring-indigo-500/40 focus-visible:outline-none';

interface KnowFirstDialogProps {
  open: boolean;
  /** The course the student wants to open (".NET"). */
  courseName: string;
  items: IncludedCourse[];
  /** The first course that is not finished yet. */
  next: IncludedCourse | undefined;
  onKnow: () => void;
  onStartNext: () => void;
  onClose: () => void;
}

/** Asked before the main course: the student either knows the first courses already, or starts with them. */
export const KnowFirstDialog: React.FC<KnowFirstDialogProps> = ({ open, courseName, items, next, onKnow, onStartNext, onClose }) => {
  const { t } = useLanguage();
  return (
    <Modal open={open} onClose={onClose} title={t('knowFirst.title', { name: courseName })}>
      <p className="text-base text-slate-600 dark:text-[#C3CAE6]">{t('knowFirst.text', { name: courseName })}</p>
      <ul className="mt-4 space-y-2">
        {items.map((item, i) => (
          <li key={item.id} className="flex items-center gap-3 font-semibold text-slate-900 dark:text-white">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-sm font-extrabold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200">{i + 1}</span>
            {item.title}
          </li>
        ))}
      </ul>
      <div className="mt-6 space-y-3">
        <button type="button" onClick={onKnow} className={`${BUTTON} bg-indigo-600 text-white hover:bg-indigo-700`}>
          <Check className="h-5 w-5 shrink-0" strokeWidth={3} />
          {t(`knowFirst.know${countForm(items.length)}`, { n: items.length })}
        </button>
        {next && (
          <button type="button" onClick={onStartNext} className={`${BUTTON} bg-[#FFC83D] text-slate-900 hover:bg-[#FFD666]`}>
            {t('knowFirst.start', { name: next.title })}
            <ArrowRight className="h-5 w-5 shrink-0" strokeWidth={2.5} />
          </button>
        )}
      </div>
    </Modal>
  );
};
