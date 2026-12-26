import React from 'react';
import { Bot, History, Loader2, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { AiConversation } from '../../types';

/** Left side of the AI assistant: its name, a new chat and the earlier conversations. On a phone it opens instead of the chat. */
export const AssistantSidebar: React.FC<{
  /** Undefined while loading, null when the request failed. */
  history: AiConversation[] | null | undefined;
  currentId: string | null;
  /** Phone only: the list is shown instead of the chat. */
  open: boolean;
  onBack: () => void;
  onNew: () => void;
  onOpen: (conversation: AiConversation) => void;
  onDelete: (conversation: AiConversation) => void;
}> = ({ history, currentId, open, onBack, onNew, onOpen, onDelete }) => {
  const { t, fmt } = useLanguage();
  return (
    <aside className={`${open ? 'flex' : 'hidden'} w-full flex-col border-slate-200 bg-white lg:flex lg:w-72 lg:shrink-0 lg:border-r dark:border-[#232D52] dark:bg-[#121A33]`}>
      <div className="flex items-center gap-3 p-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_8px_20px_-10px_#4F46E5]">
          <Bot className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-extrabold leading-tight text-slate-900 dark:text-white">{t('ai.assistantTitle')}</h1>
          <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{t('ai.assistantHint')}</p>
        </div>
      </div>
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={onNew}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-bold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-[#2C3866] dark:text-slate-200 dark:hover:border-indigo-400 dark:hover:text-white"
        >
          <Plus className="h-4 w-4" /> {t('ai.newChat')}
        </button>
      </div>
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2 dark:border-[#232D52]">
        <History className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
        <h2 className="flex-1 text-sm font-extrabold text-slate-800 dark:text-slate-100">{t('ai.history')}</h2>
        <button type="button" onClick={onBack} className="text-xs font-bold text-indigo-600 lg:hidden dark:text-indigo-300">
          {t('ai.historyBack')}
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        {history === undefined && <Loader2 className="mx-auto mt-6 h-5 w-5 animate-spin text-slate-400" />}
        {history === null && <p className="p-3 text-sm text-rose-600 dark:text-rose-400">{t('ai.historyError')}</p>}
        {history?.length === 0 && <p className="p-3 text-sm text-slate-500 dark:text-slate-400">{t('ai.historyEmpty')}</p>}
        {history?.map((c) => (
          <div key={c.id} className={`flex items-center rounded-xl transition ${c.id === currentId ? 'bg-indigo-50 dark:bg-indigo-500/20' : 'hover:bg-slate-50 dark:hover:bg-white/5'}`}>
            <button type="button" onClick={() => onOpen(c)} aria-current={c.id === currentId} className="flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-left">
              <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-slate-700 dark:text-slate-200">{c.title}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{fmt.dateTime(c.lastMessageAt)}</span>
              </span>
            </button>
            <button type="button" onClick={() => onDelete(c)} aria-label={`${t('common.delete')}: ${c.title}`} className="mr-1 rounded-lg p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
};
