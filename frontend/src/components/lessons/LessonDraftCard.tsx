import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { DraftRow } from './useLessonMaker';

const TEXT = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100';

/** One lesson the AI has written: the admin reads it, corrects it, or unticks it so it is not saved. */
export const LessonDraftCard: React.FC<{ draft: DraftRow; open: boolean; onChange: (part: Partial<DraftRow>) => void }> = ({ draft, open: openAtFirst, onChange }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(openAtFirst);
  const Arrow = open ? ChevronUp : ChevronDown;
  return (
    <li className={`rounded-2xl border border-slate-200 p-3 dark:border-[#2C3866] ${draft.selected ? '' : 'opacity-60'}`}>
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={draft.selected}
          onChange={(e) => onChange({ selected: e.target.checked })}
          aria-label={t('lessonMaker.take', { title: draft.title })}
          className="h-5 w-5 shrink-0 accent-indigo-600"
        />
        <input value={draft.title} maxLength={120} onChange={(e) => onChange({ title: e.target.value })} aria-label={t('lessonMaker.lessonTitle')} className={`${TEXT} min-w-0 flex-1 font-bold`} />
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={t(open ? 'ai.term.collapse' : 'ai.term.edit')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1A2142]"
        >
          <Arrow className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <textarea
          value={draft.content}
          rows={10}
          onChange={(e) => onChange({ content: e.target.value })}
          aria-label={t('lessonMaker.lessonText')}
          className={`${TEXT} mt-3 resize-y text-sm leading-relaxed`}
        />
      )}
    </li>
  );
};
