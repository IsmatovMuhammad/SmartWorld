import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ClipboardList, Lock, PartyPopper } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { cn } from '../../lib/format';
import { glassSurface } from '../../lib/glass';
import type { LearningPath, LocalizedText } from '../../types';
import { AsyncView } from '../../components/ui/PageParts';
import { Mascot } from '../../components/Mascot/Mascot';
import { ActivityChartCard } from '../../components/student/ActivityChartCard';

/** Card surface in the dashboard's navy palette. */
const card = `rounded-2xl p-5 ${glassSurface}`;

const Bar: React.FC<{ pct: number; color: string; track?: string }> = ({ pct, color, track }) => (
  <div className={cn('h-2 overflow-hidden rounded-full', track ?? 'bg-slate-100 dark:bg-[#232D52]')}>
    <div className={cn('h-full rounded-full transition-all duration-700', color)} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
  </div>
);

const Stat: React.FC<{ label: string; value: string; children: React.ReactNode }> = ({ label, value, children }) => (
  <div className={card}>
    <p className="text-sm text-slate-500 dark:text-[#8A93B5]">{label}</p>
    <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{value}</p>
    <div className="mt-2 text-sm">{children}</div>
  </div>
);

const SmallEmpty: React.FC<{ icon: React.ReactNode; text: string }> = ({ icon, text }) => (
  <div className={cn(card, 'flex items-center gap-3 border-dashed text-sm text-slate-500 dark:text-[#8A93B5]')}>
    <span className="text-slate-400 dark:text-[#5E6789]">{icon}</span>
    {text}
  </div>
);

/** CEFR chips and the next lesson, from /student/path. */
const PathCard: React.FC<{ path: LearningPath }> = ({ path }) => {
  const { t, language } = useLanguage();
  const name = (x: LocalizedText) => (language === 'en' ? x.en : x[language as 'tg' | 'ru']) || x.en;
  const current = [...path.sections].reverse().find((s) => s.isUnlocked) ?? path.sections[0];
  const next = path.sections.flatMap((s) => s.levels).find((l) => l.isUnlocked && !l.isCompleted) ?? null;
  const total = current ? current.levels.length : 0;
  const done = current ? current.completedLevels : 0;

  return (
    <div className={cn(card, 'lg:col-span-4')}>
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('student.dashboard.learningPath')}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {path.sections.map((s) => {
          const complete = s.levels.length > 0 && s.completedLevels === s.levels.length;
          const isCurrent = s.key === current?.key && !complete;
          return (
            <span
              key={s.key}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold',
                complete && 'border-transparent bg-emerald-50 text-emerald-700 dark:bg-[#1A3A2E] dark:text-[#4FD1A5]',
                isCurrent && 'border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-[#7C6CFF] dark:bg-[#2A2370] dark:text-[#C9C3FF]',
                !complete && !isCurrent && 'border-transparent bg-slate-100 text-slate-400 dark:bg-[#1A2142] dark:text-[#5E6789]',
              )}
            >
              {complete ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : !s.isUnlocked && <Lock className="h-3.5 w-3.5" />}
              {s.cefr}
            </span>
          );
        })}
      </div>
      <p className="mt-5 text-sm text-slate-500 dark:text-[#8A93B5]">{next ? t('student.dashboard.nextLevel') : t('student.dashboard.pathDone')}</p>
      {next && (
        <Link to={`/student/path/${next.id}`} className="mt-1 block font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-[#C9C3FF]">
          {next.emoji} {name(next.title)} — {done}/{total}
        </Link>
      )}
      <div className="mt-3">
        <Bar pct={total ? (done / total) * 100 : 0} color="bg-emerald-500 dark:bg-[#4FD1A5]" />
      </div>
    </div>
  );
};

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t, fmt } = useLanguage();
  const state = useApi(() => studentApi.dashboard());
  const pathState = useApi(() => studentApi.learningPath());
  const path = pathState.data;

  return (
    <div className="space-y-5">
      {/* Greeting */}
      <div className="flex flex-col justify-between gap-5 rounded-3xl bg-indigo-600 p-6 text-white sm:flex-row sm:items-center dark:bg-[#2A2370]">
        <div className="flex items-center gap-5">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-white/15 dark:bg-[#3B32A0]">
            <Mascot state="idle" size={84} />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{t('student.dashboard.hello', { name: user?.firstName ?? '' })}</h1>
            <p className="mt-1 text-indigo-100 dark:text-[#C9C3FF]">{t('student.dashboard.subtitle')}</p>
            {path && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <div className="w-48">
                  <Bar
                    pct={path.totalLevels ? (path.completedLevels / path.totalLevels) * 100 : 0}
                    color="bg-[#FFD36B]"
                    track="bg-white/20 dark:bg-[#3B32A0]"
                  />
                </div>
                <span className="text-sm font-medium text-[#FFD36B]">
                  {t('student.dashboard.levelsDone', { done: path.completedLevels, total: path.totalLevels })}
                </span>
              </div>
            )}
          </div>
        </div>
        <Link
          to="/student/path"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:text-[#2A2370]"
        >
          {t('path.continue')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <AsyncView state={state}>
        {(d) => {
          const p = d.progress;
          return (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label={t('stat.coins')} value={fmt.number(p.totalCoins)}>
                  <span className="text-emerald-600 dark:text-emerald-300">{t('student.dashboard.coinsHint')}</span>
                </Stat>
                <Stat label={t('stat.streak')} value={t('common.days', { n: p.currentStreak })}>
                  <span className="text-amber-600 dark:text-[#FFC24B]">{t('student.dashboard.bestStreak', { n: p.longestStreak })}</span>
                </Stat>
                <Stat label={t('stat.overallProgress')} value={`${p.progressPercent}%`}>
                  <div className="pt-1.5">
                    <Bar pct={p.progressPercent} color="bg-indigo-500 dark:bg-[#7C6CFF]" />
                  </div>
                </Stat>
                <Stat label={t('stat.accuracy')} value={`${p.accuracyPercent}%`}>
                  <span className="text-emerald-600 dark:text-[#4FD1A5]">
                    {t('student.dashboard.accuracyHint', { correct: p.correctAnswers, total: p.totalAnswers })}
                  </span>
                </Stat>
              </div>

              <div className="grid gap-5 lg:grid-cols-12">
                <ActivityChartCard className="lg:col-span-8" />
                {path ? <PathCard path={path} /> : <div className={cn(card, 'lg:col-span-4')} />}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                  {d.pendingHomework.length === 0 && <SmallEmpty icon={<PartyPopper className="h-5 w-5" />} text={t('empty.homework.student.title')} />}
                  {d.pendingHomework.map((hw) => (
                    <Link key={hw.id} to={(hw.levelsTotal ?? 0) > 0 ? `/student/homework/${hw.id}` : "/student/homework"} className={cn(card, 'flex items-center gap-4 transition hover:border-amber-300 dark:hover:border-[#5A4A20]')}>
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-[#3A2A10] dark:text-[#FFC24B]">
                        <ClipboardList className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">{hw.title}</p>
                        <p className="truncate text-sm text-slate-500 dark:text-[#8A93B5]">{t('student.dashboard.dueOn', { date: fmt.date(hw.dueDate) })}</p>
                      </div>
                    </Link>
                  ))}
              </div>
            </>
          );
        }}
      </AsyncView>
    </div>
  );
};
