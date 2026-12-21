import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Lock, Star, Trophy, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../context/LanguageContext';
import { studentApi } from '../../../lib/api';
import { useApi } from '../../../lib/useApi';
import { AsyncView } from '../../../components/ui/PageParts';
import type { LearningPath, LocalizedText, PathLevelSummary, PathSection } from '../../../types';
import leoImage from '../../../assets/leo.png';
import { HexNode, PathAction, PathCard, PathRoad, PathRow, PathStatus } from '../../../components/path/PathParts';

type NodeState = 'done' | 'current' | 'open' | 'locked';

const pick = (text: LocalizedText, language: string) => (language === 'tg' ? text.tg : language === 'ru' ? text.ru : text.en);

/** The section the student is working on: the first one with an open, unfinished level. */
function startSection(path: LearningPath): string {
  const working = path.sections.find((s) => s.levels.some((l) => l.isUnlocked && !l.isCompleted));
  return (working ?? [...path.sections].reverse().find((s) => s.isUnlocked) ?? path.sections[0]).key;
}

/** Duolingo-style learning path: sections by CEFR level, each a winding road of levels that open with XP. */
export const StudentPathPage: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const state = useApi(() => studentApi.learningPath());

  return (
    <div className="mx-auto max-w-3xl pb-16" style={{ fontFamily: "'Nunito', sans-serif" }}>
      <button
        type="button"
        onClick={() => navigate('/student/lessons')}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('path.back')}
      </button>
      <AsyncView state={state}>{(path) => <PathView path={path} />}</AsyncView>
    </div>
  );
};

const PathView: React.FC<{ path: LearningPath }> = ({ path }) => {
  const { t, language } = useLanguage();
  const [sectionKey, setSectionKey] = useState(() => startSection(path));
  const [lockedTab, setLockedTab] = useState<PathSection | null>(null);
  const section = path.sections.find((s) => s.key === sectionKey) ?? path.sections[0];
  const sectionIndex = path.sections.indexOf(section);

  // The closest level still locked: how much XP is left to open it.
  const nextLocked = useMemo(
    () => path.sections.flatMap((s) => s.levels).find((l) => !l.isUnlocked) ?? null,
    [path],
  );

  const chooseSection = (s: PathSection) => {
    if (!s.isUnlocked) {
      setLockedTab((cur) => (cur?.key === s.key ? null : s));
      return;
    }
    setLockedTab(null);
    setSectionKey(s.key);
  };

  return (
    <div className="space-y-6">
      {/* XP summary */}
      <div className="grid grid-cols-3 gap-3">
        <SummaryTile icon={<Zap className="h-5 w-5 fill-[#FBBF24] text-[#FBBF24]" />} value={t('path.xp', { xp: path.totalXp })} label={t('path.statTotalXp')} />
        <SummaryTile icon={<Check className="h-5 w-5 text-[#10B981]" strokeWidth={3.5} />} value={`${path.completedLevels}/${path.totalLevels}`} label={t('path.statLevels')} />
        <SummaryTile
          icon={<Lock className="h-5 w-5 text-[#0EA5E9]" strokeWidth={3} />}
          value={nextLocked ? t('path.xp', { xp: nextLocked.requiredXp - path.totalXp }) : '✓'}
          label={nextLocked ? t('path.statToNext') : t('path.statAllOpen')}
        />
      </div>

      {/* Sections by CEFR level */}
      <div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {path.sections.map((s) => {
            const active = s.key === section.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => chooseSection(s)}
                aria-pressed={active}
                className={`group flex items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left transition-[transform,box-shadow] duration-100 active:scale-[0.98] ${
                  s.isUnlocked
                    ? active
                      ? 'text-white'
                      : 'border-slate-200 bg-white text-slate-700 shadow-[0_8px_20px_-10px_#E2E8F0] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:shadow-[0_8px_20px_-10px_#334155] dark:hover:bg-slate-800'
                    : 'border-slate-200 bg-slate-100 text-slate-400 shadow-[0_8px_20px_-10px_#E2E8F0] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-500 dark:shadow-[0_8px_20px_-10px_#1E293B]'
                }`}
                style={active ? { backgroundColor: s.color, borderColor: s.color, boxShadow: `0 10px 24px -12px ${s.shadow}` } : undefined}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black"
                  style={
                    s.isUnlocked
                      ? active
                        ? { backgroundColor: 'rgba(255,255,255,0.25)', color: 'white' }
                        : { backgroundColor: `${s.color}22`, color: s.shadow }
                      : undefined
                  }
                >
                  {s.isUnlocked ? s.cefr : <Lock className="h-4 w-4" strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-extrabold leading-tight">{s.name}</span>
                  <span className={`block truncate text-xs font-bold ${active ? 'text-white/80' : 'opacity-70'}`}>
                    {s.isUnlocked ? t('path.levelsDone', { done: s.completedLevels, total: s.levels.length }) : t('path.needXp', { xp: s.requiredXp })}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {lockedTab && (
          <LockedCard
            title={t('path.sectionLocked', { name: lockedTab.name })}
            required={lockedTab.requiredXp}
            current={path.totalXp}
            onClose={() => setLockedTab(null)}
          />
        )}
      </div>

      {/* Section banner */}
      <div
        className="relative overflow-hidden rounded-3xl px-6 py-5 text-white"
        style={{ backgroundColor: section.color, boxShadow: `0 10px 24px -12px ${section.shadow}` }}
      >
        <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-14 right-20 h-32 w-32 rounded-full bg-white/10" />
        <p className="relative text-xs font-extrabold uppercase tracking-widest text-white/80">
          {t('path.section', { n: sectionIndex + 1 })} · {section.cefr}
        </p>
        <h1 className="relative mt-0.5 text-2xl font-extrabold leading-tight sm:text-3xl">{section.name}</h1>
        <p className="relative text-sm font-bold text-white/90">{pick(section.subtitle, language)}</p>
        <div className="relative mt-4 flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-black/15">
            <div
              className="h-full rounded-full bg-white transition-[width] duration-500"
              style={{ width: `${section.levels.length ? (section.completedLevels / section.levels.length) * 100 : 0}%` }}
            />
          </div>
          <span className="text-sm font-extrabold">
            {section.completedLevels}/{section.levels.length}
          </span>
        </div>
      </div>

      <SectionPath key={section.key} section={section} totalXp={path.totalXp} levelXp={path.levelXp} />
    </div>
  );
};

const SummaryTile: React.FC<{ icon: React.ReactNode; value: string; label: string }> = ({ icon, value, label }) => (
  <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#232D52] dark:bg-[#141C36] px-3 py-3">
    <div className="flex items-center gap-1.5 text-lg font-extrabold text-slate-800 dark:text-white">
      {icon}
      <span className="truncate">{value}</span>
    </div>
    <p className="mt-0.5 truncate text-xs font-bold text-slate-500 dark:text-slate-400">{label}</p>
  </div>
);

/** "You need N XP": what a locked section or level says when the student taps it. */
const LockedCard: React.FC<{ title: string; required: number; current: number; onClose?: () => void; compact?: boolean }> = ({
  title,
  required,
  current,
  onClose,
  compact,
}) => {
  const { t } = useLanguage();
  const missing = Math.max(0, required - current);
  return (
    <div className={`${compact ? '' : 'mt-3 rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-[#232D52] dark:bg-[#141C36] p-4'}`} role="status">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <Lock className="h-5 w-5" strokeWidth={3} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-slate-800 dark:text-white">{title}</p>
          <p className="mt-0.5 text-sm font-bold text-slate-500 dark:text-slate-400">{t('path.lockedXp', { required, current })}</p>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="text-xl font-extrabold leading-none text-slate-400 hover:text-slate-600" aria-label={t('common.close')}>
            ×
          </button>
        )}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div className="h-full rounded-full bg-[#FBBF24]" style={{ width: `${Math.min(100, (current / Math.max(1, required)) * 100)}%` }} />
        </div>
        <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
          {current}/{required} XP
        </span>
      </div>
      <p className="mt-2 text-xs font-bold text-[#B45309]">{t('path.needMore', { n: missing })}</p>
    </div>
  );
};

const SectionPath: React.FC<{ section: PathSection; totalXp: number; levelXp: number }> = ({ section, totalXp, levelXp }) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [openId, setOpenId] = useState<number | null>(null);
  const currentId = section.levels.find((l) => l.isUnlocked && !l.isCompleted)?.id ?? null;
  const allDone = section.levels.length > 0 && section.levels.every((l) => l.isCompleted);

  // Close the popover with Escape.
  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId]);

  const stateOf = (level: PathLevelSummary): NodeState =>
    level.isCompleted ? 'done' : !level.isUnlocked ? 'locked' : level.id === currentId ? 'current' : 'open';

  const leo = (
    <img src={leoImage} alt="" aria-hidden draggable={false} className="pointer-events-none h-32 w-auto select-none drop-shadow-md" />
  );
  const leoIndex = Math.max(0, section.levels.findIndex((l) => l.id === currentId));

  return (
    <PathRoad>
      {section.levels.map((level, i) => {
        const state = stateOf(level);
        const open = openId === level.id;
        const title = pick(level.title, language);
        const toggle = () => setOpenId(open ? null : level.id);
        return (
          <PathRow
            key={level.id}
            index={i}
            color={section.color}
            walked={state === 'done'}
            last={false}
            raised={open}
            aside={i === leoIndex ? leo : undefined}
            node={
              <HexNode
                state={state}
                color={section.color}
                onClick={toggle}
                label={`${t('path.level', { n: i + 1 })}: ${title}`}
                expanded={open}
                badge={
                  state === 'done' && level.timesCompleted > 1 ? (
                    <span className="absolute -right-1 top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-[#F97316] px-1 text-[11px] font-black text-white dark:border-[#0B1226]">
                      ×{level.timesCompleted}
                    </span>
                  ) : undefined
                }
              >
                {level.emoji}
              </HexNode>
            }
            card={
              <PathCard
                state={state}
                color={section.color}
                caption={t('path.level', { n: i + 1 })}
                title={title}
                meta={state === 'locked' ? t('path.needXp', { xp: level.requiredXp }) : t('path.exercises', { n: level.exerciseCount })}
                status={<PathStatus state={state} color={section.color}>{t(`path.status.${state}`)}</PathStatus>}
                open={open}
                onToggle={toggle}
              >
                {state === 'locked' ? (
                  <LockedCard compact title={title} required={level.requiredXp} current={totalXp} />
                ) : (
                  <div className="space-y-2.5">
                    {level.timesCompleted > 0 && (
                      <p className="inline-flex items-center gap-1 text-xs font-extrabold text-[#B07D00] dark:text-[#FFD54A]">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {t('path.times', { n: level.timesCompleted })}
                      </p>
                    )}
                    <PathAction color={section.color} onClick={() => navigate(`/student/path/${level.id}`)}>
                      {state === 'done' ? t('path.repeat', { xp: levelXp }) : t('path.begin', { xp: levelXp })}
                    </PathAction>
                  </div>
                )}
              </PathCard>
            }
          />
        );
      })}

      {/* Section trophy */}
      <PathRow
        index={section.levels.length}
        color={section.color}
        walked={false}
        last
        node={
          <HexNode state={allDone ? 'done' : 'locked'} color={section.color} label={section.name}>
            <Trophy className="h-9 w-9" />
          </HexNode>
        }
        card={
          <div className="flex max-w-[340px] items-center gap-3 rounded-2xl border border-dashed border-slate-300 px-4 py-3 dark:border-[#2C3866]">
            <Trophy className={`h-6 w-6 shrink-0 ${allDone ? 'text-[#FBBF24]' : 'text-slate-400'}`} strokeWidth={2.5} />
            <p className="text-sm font-extrabold text-slate-600 dark:text-slate-300">
              {allDone ? t('path.trophyDone', { name: section.name }) : t('path.trophy', { name: section.name })}
            </p>
          </div>
        }
      />
    </PathRoad>
  );
};
