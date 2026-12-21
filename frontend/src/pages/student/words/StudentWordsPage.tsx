import React from 'react';
import { ArrowLeft, BookA, Flame, RotateCcw, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/LanguageContext';
import { useApi } from '../../../lib/useApi';
import { CATEGORIES, CATEGORY_EMOJI, EMPTY_PROGRESS, ENTRIES, dueWords, isLearned, loadWords, streak } from './wordsStore';

/** "New words": daily review of known words and word sets by topic, as flashcards. */
export const StudentWordsPage: React.FC = () => {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const state = useApi(() => loadWords(user?.userId ?? 'anon'), [user?.userId]);
  const progress = state.data ?? EMPTY_PROGRESS;

  const learned = ENTRIES.filter((e) => isLearned(progress, e.en)).length;
  const due = dueWords(progress).length;
  const days = streak(progress);

  const titleOf = (c: (typeof CATEGORIES)[number]) =>
    language === 'tg' ? c.tgTitle : language === 'ru' ? c.ruTitle : c.key.charAt(0).toUpperCase() + c.key.slice(1);

  return (
    <div className="mx-auto max-w-5xl pb-12" style={{ fontFamily: "'Nunito', sans-serif" }}>
      <button
        type="button"
        onClick={() => navigate('/student/lessons')}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('path.back')}
      </button>

      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F97316] px-5 py-4 text-white shadow-[0_8px_20px_-10px_#EA580C]">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
            <BookA className="h-7 w-7" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">{t('student.lessons.hub.wordsTitle')}</h1>
            <p className="text-sm font-bold text-white/85">{t('student.lessons.hub.wordsDesc')}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-extrabold">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-1.5">
            📚 {t('words.learned', { n: learned, total: ENTRIES.length })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-1.5">
            <Flame className="h-4 w-4 fill-[#FBBF24] text-[#FBBF24]" />
            {t('words.streak', { n: days })}
          </span>
        </div>
      </div>

      {/* Daily review */}
      <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#232D52] dark:bg-[#141C36] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0EA5E9] dark:bg-sky-950/60">
            {due > 0 ? <RotateCcw className="h-7 w-7" strokeWidth={2.5} /> : <Sparkles className="h-7 w-7" strokeWidth={2.5} />}
          </span>
          <div>
            <p className="text-lg font-extrabold text-slate-800 dark:text-white">{t('words.dailyTitle')}</p>
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">{due > 0 ? t('words.dueCount', { n: due }) : t('words.nothingDue')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/student/words/review')}
          className="h-12 w-full rounded-2xl bg-[#0EA5E9] px-6 text-sm font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_-10px_#0284C7] transition-transform active:scale-[0.98] active:shadow-none sm:w-auto"
        >
          {due > 0 ? t('words.reviewNow') : t('words.learnNew')}
        </button>
      </div>

      {/* Topics */}
      <h2 className="mt-8 text-lg font-extrabold text-slate-800 dark:text-white">{t('words.topics')}</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CATEGORIES.map((c) => {
          const words = ENTRIES.filter((e) => e.cat === c.key);
          const done = words.filter((e) => isLearned(progress, e.en)).length;
          const pct = words.length ? Math.round((done / words.length) * 100) : 0;
          const complete = done === words.length && words.length > 0;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => navigate(`/student/words/${c.key}`)}
              className="group flex flex-col items-start gap-3 rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#232D52] dark:bg-[#141C36] p-4 text-left transition hover:-translate-y-0.5 hover:border-slate-300 active:translate-y-0 dark:hover:border-white/20"
            >
              <span className="text-4xl transition-transform group-hover:scale-110">{CATEGORY_EMOJI[c.key] ?? '📘'}</span>
              <span className="w-full">
                <span className="block truncate text-base font-extrabold text-slate-800 dark:text-white">{titleOf(c)}</span>
                <span className="mt-0.5 block text-xs font-bold text-slate-500 dark:text-slate-400">
                  {complete ? t('words.topicDone') : t('words.topicCount', { n: done, total: words.length })}
                </span>
              </span>
              <span className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <span className={`block h-full rounded-full ${complete ? 'bg-[#FBBF24]' : 'bg-[#6C63FF]'}`} style={{ width: `${pct}%` }} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
