import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { Terminals } from './useTerminals';

const button = 'rounded-md p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400';

/** The right side of the terminal's title: the open terminals (when there are several), "+" for a new one, the bin deletes the one on screen. */
export const TerminalBar: React.FC<{
  terminals: Terminals;
  /** The only terminal was deleted: the panel closes, as in VS Code. */
  onLastRemoved: () => void;
}> = ({ terminals, onLastRemoved }) => {
  const { t } = useLanguage();
  const { list, active, add, remove, select } = terminals;

  const removeActive = () => {
    if (list.length === 1) onLastRemoved();
    remove(active.id);
  };

  return (
    <div className="ml-auto flex min-w-0 items-center gap-1 px-2">
      {list.length > 1 && (
        <div className="flex min-w-0 gap-1 overflow-x-auto">
          {list.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => select(x.id)}
              aria-pressed={x.id === active.id}
              aria-label={`${t('practice.ide.terminal')} ${x.number}`}
              title={`${t('practice.ide.terminal')} ${x.number}`}
              className={`h-6 min-w-6 shrink-0 rounded-md px-1.5 text-xs font-bold ${x.id === active.id ? 'bg-indigo-500 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'}`}
            >
              {x.number}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={add} title={t('practice.terminal.new')} aria-label={t('practice.terminal.new')} className={button}>
        <Plus className="h-4 w-4" />
      </button>
      <button type="button" onClick={removeActive} title={t('practice.terminal.delete')} aria-label={t('practice.terminal.delete')} className={button}>
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
};
