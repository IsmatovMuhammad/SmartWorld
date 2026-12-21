import React, { useState } from 'react';
import { Bot, CheckCircle2, ChevronDown, ChevronRight, Code2, Database, Eye, EyeOff, Lightbulb, Loader2, Table2, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { RunOutcome, TableInfo } from '../../lib/runners';
import type { SqlResult } from '../../lib/sql';
import type { LessonExercise } from '../../types';
import { languageLabel } from './CodeEditor';
import { describeDifference, describeError, type PracticeSession } from './usePracticeSession';

export const panel = 'rounded-2xl border border-white/10 bg-white/[0.03]';

export interface WorkbenchProps {
  task: LessonExercise;
  solved: boolean;
  onSolved: () => void;
  draft: string;
  onDraft: (text: string) => void;
  /** Task buttons (1, 2, 3…). */
  nav: React.ReactNode;
  /** Shown once every task is solved. */
  footer: React.ReactNode;
}

const cellText = (v: unknown): string => {
  if (v === null || v === undefined) return 'NULL';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

/** A query result as a table, like the output grid of sql-practice.com. */
export const ResultGrid: React.FC<{ result: SqlResult; max?: number }> = ({ result, max = 200 }) => {
  const { t } = useLanguage();
  if (result.columns.length === 0)
    return <p className="p-4 font-mono text-sm text-slate-300">OK{result.affected ? `, ${t('practice.rows', { n: result.affected })}` : ''}</p>;
  const shown = result.rows.slice(0, max);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead className="sticky top-0 bg-[#141C40]">
            <tr>
              {result.columns.map((c, i) => (
                <th key={i} className="whitespace-nowrap border-b border-white/10 px-3 py-2 font-extrabold text-slate-200">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, r) => (
              <tr key={r} className="odd:bg-white/[0.02] hover:bg-white/[0.05]">
                {row.map((v, c) => (
                  <td key={c} className={`whitespace-nowrap border-b border-white/5 px-3 py-1.5 ${v === null ? 'italic text-slate-500' : 'text-slate-200'}`}>
                    {cellText(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="shrink-0 border-t border-white/10 px-3 py-1.5 text-[11px] text-slate-400">
        {t('practice.rows', { n: result.rows.length })}
        {result.rows.length > shown.length && ` · ${t('practice.sql.shownFirst', { n: shown.length })}`}
      </p>
    </div>
  );
};

/** What a run printed, or its table, or its error with the line. */
export const OutcomeView: React.FC<{ outcome: RunOutcome | null; empty: string }> = ({ outcome, empty }) => {
  const { t } = useLanguage();
  if (!outcome) return <p className="m-auto p-6 text-center text-sm text-slate-500">{empty}</p>;
  if (outcome.ok && outcome.table) return <ResultGrid result={outcome.table} />;
  return (
    <div className="min-h-0 flex-1 overflow-auto p-4 font-mono text-[13px] leading-relaxed">
      {outcome.output ? <pre className="whitespace-pre-wrap text-slate-100">{outcome.output}</pre> : outcome.ok ? <p className="text-slate-500">{t('practice.noOutput')}</p> : null}
      {!outcome.ok && (
        <pre className="mt-2 whitespace-pre-wrap text-rose-400">
          {describeError(outcome, t)}
          {outcome.error.details ? `\n\n${outcome.error.details}` : ''}
        </pre>
      )}
    </div>
  );
};

export const LEVEL_STYLE = ['', 'bg-emerald-500/15 text-emerald-300', 'bg-amber-400/15 text-amber-300', 'bg-rose-500/15 text-rose-300'];

export const DifficultyBadge: React.FC<{ level: number }> = ({ level }) => {
  const { t } = useLanguage();
  const l = Math.min(3, Math.max(1, level || 1));
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${LEVEL_STYLE[l]}`}>
      {t(l === 1 ? 'practice.level.easy' : l === 2 ? 'practice.level.medium' : 'practice.level.hard')}
    </span>
  );
};

/** "Верно!" or what is wrong, with the line of the error first. */
export const Verdict: React.FC<{ session: PracticeSession }> = ({ session }) => {
  const { t } = useLanguage();
  const { outcome, difference, correct, playground } = session;
  if (!outcome) return null;
  if (correct)
    return (
      <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 px-4 py-2.5 text-sm font-bold text-emerald-300">
        <CheckCircle2 className="h-5 w-5 shrink-0" />
        {playground ? t('practice.playground.ran') : t('practice.correct')}
      </div>
    );
  const text = !outcome.ok ? describeError(outcome, t) : difference ? describeDifference(difference, t) : '';
  if (!text) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-300">
      <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <span className="whitespace-pre-wrap">{text}</span>
    </div>
  );
};

/** The AI tutor's explanation of a wrong attempt. */
export const TutorCard: React.FC<{ session: PracticeSession; onJump?: (line: number) => void }> = ({ session, onJump }) => {
  const { t } = useLanguage();
  const { tutor } = session;
  if (tutor.state === 'idle') return null;
  return (
    <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3">
      <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-indigo-200">
        <Bot className="h-4 w-4" />
        {t('practice.tutor.title')}
        {tutor.line ? (
          <button type="button" onClick={() => onJump?.(tutor.line!)} className="ml-auto rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] text-rose-200 hover:bg-rose-500/30">
            {t('practice.tutor.line', { n: tutor.line })}
          </button>
        ) : null}
      </p>
      {tutor.state === 'thinking' ? (
        <p className="flex items-center gap-2 text-sm text-indigo-100/80">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('practice.tutor.thinking')}
        </p>
      ) : tutor.state === 'failed' ? (
        <p className="text-sm text-slate-400">{t('practice.tutor.failed')}</p>
      ) : (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-indigo-50">{tutor.text}</p>
      )}
    </div>
  );
};

/** The task text with "Подсказка" and "Показать решение". */
export const TaskCard: React.FC<{ task: LessonExercise; solved: boolean; broken: boolean; onUseSolution: () => void }> = ({ task, solved, broken, onUseSolution }) => {
  const { t } = useLanguage();
  const [hint, setHint] = useState(false);
  const [solution, setSolution] = useState(false);
  const sql = task.kind === 'sql';
  return (
    <>
      <div className={`${panel} p-4`}>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-300">
            {sql ? <Database className="h-3 w-3" /> : <Code2 className="h-3 w-3" />}
            {sql ? `SQL · ${languageLabel(task.codeLanguage || 'postgresql')}` : languageLabel(task.codeLanguage)}
          </span>
          <DifficultyBadge level={task.difficulty} />
          {solved && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
        </div>
        <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-100">{task.prompt}</p>
        {sql && task.codeLanguage && task.codeLanguage !== 'postgresql' && (
          <p className="mt-2 text-[11px] text-slate-500">{t('practice.dialectNote', { name: languageLabel(task.codeLanguage) })}</p>
        )}
        {broken && <p className="mt-3 text-sm text-rose-300">{t('practice.brokenTask')}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setHint((v) => !v)} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/15">
          <Lightbulb className="h-4 w-4" />
          {t('practice.hint')}
        </button>
        <button type="button" onClick={() => setSolution((v) => !v)} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-bold text-slate-200 hover:bg-white/15">
          {solution ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {solution ? t('practice.sql.hideSolution') : t('practice.sql.solution')}
        </button>
      </div>
      {hint && <p className="rounded-xl bg-amber-400/10 p-3 text-sm text-amber-200">💡 {task.hint || t('practice.noHint')}</p>}
      {solution && (
        <div className="rounded-xl bg-black/50 p-3">
          <pre className="max-h-64 overflow-auto whitespace-pre font-mono text-[13px] text-sky-200">{task.solution}</pre>
          <button type="button" onClick={onUseSolution} className="mt-2 text-[11px] font-bold text-indigo-300 hover:text-indigo-200">
            {t('practice.sql.useSolution')}
          </button>
        </div>
      )}
    </>
  );
};

/** The practice tables with their columns; a click on a column puts its name into the code. */
export const TablesPanel: React.FC<{ tables: TableInfo[]; loading: boolean; onInsert: (name: string) => void }> = ({ tables, loading, onInsert }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const current = open === undefined ? tables[0]?.name : open;
  return (
    <div className={panel}>
      <p className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5 text-sm font-extrabold text-slate-100">
        <Database className="h-4 w-4 text-indigo-300" />
        {t('practice.sql.tables')}
      </p>
      {loading && (
        <p className="flex items-center gap-2 px-4 py-3 text-xs text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t('practice.starting')}
        </p>
      )}
      {tables.map((tb) => (
        <div key={tb.name} className="border-b border-white/5 last:border-b-0">
          <button type="button" onClick={() => setOpen(current === tb.name ? null : tb.name)} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm font-bold text-indigo-200 hover:bg-white/5">
            {current === tb.name ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            <Table2 className="h-3.5 w-3.5" />
            {tb.name}
          </button>
          {current === tb.name && (
            <ul className="space-y-0.5 px-4 pb-2.5 pl-10">
              {tb.columns.map((c) => (
                <li key={c.name} className="flex justify-between gap-2 font-mono text-[12px]">
                  <button type="button" className="truncate text-slate-200 hover:text-sky-300" title={t('practice.sql.insert')} onClick={() => onInsert(c.name)}>
                    {c.name}
                  </button>
                  <span className="shrink-0 uppercase text-slate-500">{c.type.replace('character varying', 'varchar').replace('timestamp without time zone', 'timestamp')}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
};

/** Appends a word to the code with a space if needed. */
export const appendWord = (code: string, word: string) => code + (code && !/\s$/.test(code) ? ' ' : '') + word;
