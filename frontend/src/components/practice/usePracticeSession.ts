import { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { tutorApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { expectedOutcome, findDifference, openRunner, type Difference, type RunOutcome, type Runner, type TableInfo } from '../../lib/runners';
import type { LessonExercise } from '../../types';

export interface LogEntry {
  kind: 'cmd' | 'out' | 'ok' | 'err' | 'info';
  text: string;
}

export interface Tutor {
  state: 'idle' | 'thinking' | 'done' | 'failed';
  text: string;
  line?: number | null;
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
 * student's code, the line of an error, a log for the terminal, and the AI tutor that explains a wrong attempt.
 * Playground tasks are not compared: they count once the code runs without an error.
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
  const [log, setLog] = useState<LogEntry[]>([]);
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
        if (!playground) {
          const exp = await expectedOutcome(task);
          if (!alive) return;
          setExpected(exp);
          setBroken(!exp.ok || (task.kind === 'sql' && !exp.table?.columns.length));
        }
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
  }, [task.kind, task.codeLanguage, task.setup, task.solution, playground]);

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
        if (attempt.current === mine) setTutor({ state: 'failed', text: extractApiError(err) });
      }
    },
    [language, t, task.id],
  );

  const run = useCallback(
    async (code: string) => {
      const box = runner.current;
      const text = code.trim();
      if (!box || !text || running) return;
      attempt.current += 1;
      setRunning(true);
      setTutor({ state: 'idle', text: '' });
      setLog((l) => [...l, { kind: 'cmd', text: text.split('\n')[0] + (text.includes('\n') ? ' …' : '') }]);
      try {
        const result = await box.run(code);
        setOutcome(result);
        if (result.ok && result.output) setLog((l) => [...l, { kind: 'out', text: result.output! }]);
        if (result.ok && result.table) setLog((l) => [...l, { kind: 'out', text: t('practice.rows', { n: result.table!.rows.length }) }]);
        if (!result.ok) {
          if (result.output) setLog((l) => [...l, { kind: 'out', text: result.output! }]);
          setLog((l) => [...l, { kind: 'err', text: describeError(result, t) + (result.error.details ? `\n${result.error.details}` : '') }]);
        }

        if (playground) {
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
          setLog((l) => [...l, { kind: 'ok', text: `✓ ${t('practice.correct')}` }]);
          if (!solved) onSolved();
        } else {
          if (diff.kind !== 'error') setLog((l) => [...l, { kind: 'err', text: `✗ ${describeDifference(diff, t)}` }]);
          if (diff.kind !== 'notSelect') void explain(code, result, diff);
        }
      } finally {
        setRunning(false);
      }
    },
    [broken, expected, explain, onSolved, playground, running, solved, t, task],
  );

  const reset = useCallback(async () => {
    if (!runner.current || running) return;
    setRunning(true);
    await runner.current.reset();
    setRunning(false);
    setOutcome(null);
    setDifference(null);
    setCorrect(false);
    setTutor({ state: 'idle', text: '' });
    setLog((l) => [...l, { kind: 'info', text: t('practice.resetDone') }]);
  }, [running, t]);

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
    log,
    clearLog: () => setLog([]),
    tutor,
    errorLine,
    run,
    reset,
    playground,
  };
}

export type PracticeSession = ReturnType<typeof usePracticeSession>;
