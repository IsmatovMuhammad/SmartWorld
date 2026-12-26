import { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { tutorApi } from '../../lib/api';
import { apiErrorCode, extractApiError } from '../../lib/axios';
import { expectedOutcome, findDifference, openRunner, type Difference, type RunOutcome, type Runner, type TableInfo } from '../../lib/runners';
import type { LessonExercise } from '../../types';
import { useTerminals, type LogEntry } from './useTerminals';

export interface Tutor {
  state: 'idle' | 'thinking' | 'done' | 'failed';
  text: string;
  line?: number | null;
  /** Today's AI answers are used up: show that reason instead of the usual "not available". */
  limited?: boolean;
}

type T = ReturnType<typeof useLanguage>['t'];

/** The student's words for what differs from the expected result. */
export function describeDifference(d: Difference, t: T): string {
  switch (d.kind) {
    case 'error':
      return t('practice.diff.error');
    case 'notSelect':
      return t('practice.needSelect');
    case 'columns':
      return t('practice.diff.columns', { got: d.got, want: d.want, names: d.names.join(', ') });
    case 'columnOrder':
      return t('practice.diff.columnOrder', { names: d.names.join(', ') });
    case 'rows':
      return t('practice.diff.rows', { got: d.got, want: d.want });
    case 'order':
      return t('practice.diff.order');
    case 'missingRow':
      return t('practice.diff.missingRow', { row: d.row });
    case 'extraRow':
      return t('practice.diff.extraRow', { row: d.row });
    case 'outputLine':
      return t('practice.diff.outputLine', { line: d.line, got: d.got || '∅', want: d.want || '∅' });
    case 'outputLength':
      return t('practice.diff.outputLength', { got: d.got, want: d.want });
  }
}

/** An engine's error in the student's words: the line first, then the message. */
export function describeError(outcome: RunOutcome, t: T): string {
  if (outcome.ok) return '';
  const e = outcome.error;
  const message = e.message === 'timeout' ? t('practice.timeout') : e.message;
  return e.line ? t('practice.errorAtLine', { line: e.line, message }) : message;
}

/**
 * Everything a practice screen needs for one task: its engine, the expected result, running and checking the
 * student's code, the line of an error, the terminals, and the AI tutor that explains a wrong attempt.
 * A playground task whose model answer does not work cannot be compared: it counts once the code runs without an error.
 */
export function usePracticeSession(task: LessonExercise, solved: boolean, onSolved: () => void) {
  const { t, language } = useLanguage();
  const playground = task.environment === 'playground';
  const runner = useRef<Runner | null>(null);
  const [loading, setLoading] = useState(true);
  const [engineError, setEngineError] = useState('');
  const [expected, setExpected] = useState<RunOutcome | null>(null);
  const [broken, setBroken] = useState(false);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [difference, setDifference] = useState<Difference | null>(null);
  const [correct, setCorrect] = useState(false);
  const [running, setRunning] = useState(false);
  const terminals = useTerminals();
  const { write } = terminals;
  const activeTerminal = terminals.active.id;
  /** The terminal of the last run: only there the AI tutor answers. */
  const [ranIn, setRanIn] = useState(activeTerminal);
  const [tutor, setTutor] = useState<Tutor>({ state: 'idle', text: '' });
  const attempt = useRef(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setEngineError('');
    (async () => {
      try {
        const box = await openRunner(task);
        if (!alive) return void box.close();
        runner.current = box;
        const exp = await expectedOutcome(task);
        if (!alive) return;
        setExpected(exp);
        setBroken(!exp.ok || (task.kind === 'sql' && !exp.table?.columns.length));
        if (task.kind === 'sql') setTables(await box.tables());
      } catch (err) {
        if (alive) setEngineError(err instanceof Error ? err.message : String(err));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      runner.current?.close();
      runner.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.kind, task.codeLanguage, task.setup, task.solution]);

  const explain = useCallback(
    async (code: string, result: RunOutcome, diff: Difference | null) => {
      if (!task.id) return;
      const mine = attempt.current;
      setTutor({ state: 'thinking', text: '' });
      try {
        const answer = await tutorApi.explain({
          exerciseId: task.id,
          code,
          error: result.ok ? undefined : [result.error.message, result.error.details].filter(Boolean).join('\n'),
          errorLine: result.ok ? undefined : result.error.line,
          difference: diff && diff.kind !== 'error' ? describeDifference(diff, t) : undefined,
          language,
        });
        if (attempt.current === mine) setTutor({ state: 'done', text: answer.text, line: answer.line });
      } catch (err) {
        if (attempt.current === mine) setTutor({ state: 'failed', text: extractApiError(err), limited: apiErrorCode(err) === 'ai_daily_limit' });
      }
    },
    [language, t, task.id],
  );

  /** The command is what the terminal shows for this run; without one, the first line of the code. */
  const run = useCallback(
    async (code: string, command?: string) => {
      const box = runner.current;
      const text = code.trim();
      if (!box || !text || running) return;
      attempt.current += 1;
      // The lines of this run stay in its terminal, also when the student opens another one meanwhile.
      const print = (entry: LogEntry) => write(activeTerminal, entry);
      setRanIn(activeTerminal);
      setRunning(true);
      setTutor({ state: 'idle', text: '' });
      print({ kind: 'cmd', text: command ?? text.split('\n')[0] + (text.includes('\n') ? ' …' : '') });
      try {
        const result = await box.run(code);
        setOutcome(result);
        if (result.ok && result.output) print({ kind: 'out', text: result.output! });
        if (result.ok && result.table) print({ kind: 'out', text: t('practice.rows', { n: result.table!.rows.length }) });
        if (!result.ok) {
          if (result.output) print({ kind: 'out', text: result.output! });
          print({ kind: 'err', text: describeError(result, t) + (result.error.details ? `\n${result.error.details}` : '') });
        }

        if (playground && broken) {
          setDifference(result.ok ? null : { kind: 'error' });
          setCorrect(result.ok);
          if (result.ok && !solved) onSolved();
          if (!result.ok) void explain(code, result, null);
          return;
        }
        if (broken || !expected) return;
        const diff = findDifference(result, expected, task);
        setDifference(diff);
        setCorrect(!diff);
        if (!diff) {
          print({ kind: 'ok', text: `✓ ${t('practice.correct')}` });
          if (!solved) onSolved();
        } else {
          if (diff.kind !== 'error') print({ kind: 'err', text: `✗ ${describeDifference(diff, t)}` });
          if (diff.kind !== 'notSelect') void explain(code, result, diff);
        }
      } finally {
        setRunning(false);
      }
    },
    [activeTerminal, broken, expected, explain, onSolved, playground, running, solved, t, task, write],
  );

  const reset = useCallback(async () => {
    if (!runner.current || running) return;
    setRunning(true);
    try {
      await runner.current.reset();
    } catch (err) {
      setEngineError(err instanceof Error ? err.message : String(err));
      return;
    } finally {
      setRunning(false);
    }
    setOutcome(null);
    setDifference(null);
    setCorrect(false);
    setTutor({ state: 'idle', text: '' });
    write(activeTerminal, { kind: 'info', text: t('practice.resetDone') });
  }, [activeTerminal, running, t, write]);

  const errorLine = outcome && !outcome.ok ? (outcome.error.line ?? null) : tutor.state === 'done' ? (tutor.line ?? null) : null;

  return {
    loading,
    engineError,
    expected,
    broken,
    tables,
    outcome,
    difference,
    correct,
    running,
    terminals,
    /** The lines of the terminal on screen. */
    log: terminals.active.log,
    clearLog: () => terminals.clear(activeTerminal),
    print: (entries: LogEntry[]) => write(activeTerminal, ...entries),
    tutorInTerminal: ranIn === activeTerminal,
    tutor,
    errorLine,
    run,
    reset,
  };
}

export type PracticeSession = ReturnType<typeof usePracticeSession>;
