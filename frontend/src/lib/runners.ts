/**
 * Runs a practice task's code in the student's browser: SQL on PostgreSQL (PGlite, every dialect through
 * sqlDialects.ts), JavaScript in a Web Worker, Python with Pyodide in a Web Worker. Other languages (C#, Java, C++ …)
 * are run by our own server on localhost.
 * Every error comes back with the line of the student's code it points at.
 */
import type { LessonExercise } from '../types';
import { codeApi } from './api';
import { extractApiError } from './axios';
import { codeLanguage, runsInBrowser } from './codeLanguages';
import { metaCommand, openSandbox, sameResult, type SqlResult, type SqlSandbox } from './sql';
import { lineOf, type SqlDialect } from './sqlDialects';

export interface RunError {
  message: string;
  /** Line of the student's code (1-based), when the engine tells it. */
  line?: number;
  column?: number;
  /** The whole message (a Python traceback, for example), for the terminal. */
  details?: string;
}

export type RunOutcome =
  | { ok: true; table?: SqlResult; output?: string }
  | { ok: false; error: RunError; output?: string };

export interface TableInfo {
  name: string;
  columns: { name: string; type: string }[];
}

export interface Runner {
  run: (code: string) => Promise<RunOutcome>;
  /** SQL: puts the tables back as the setup made them. */
  reset: () => Promise<void>;
  close: () => void;
  /** SQL: the practice tables and their columns. */
  tables: () => Promise<TableInfo[]>;
}

export const isSqlTask = (task: Pick<LessonExercise, 'kind'>) => task.kind === 'sql';
export const taskLanguage = (task: Pick<LessonExercise, 'kind' | 'codeLanguage'>): string =>
  task.kind === 'sql' ? task.codeLanguage || 'postgresql' : task.codeLanguage || 'python';

/** Opens the engine a task needs. The setup of an SQL task creates its tables; code tasks start empty. */
export async function openRunner(task: Pick<LessonExercise, 'kind' | 'codeLanguage' | 'setup'>): Promise<Runner> {
  if (task.kind === 'sql') return openSqlRunner(task.setup, (task.codeLanguage || 'postgresql') as SqlDialect);
  if (task.codeLanguage === 'javascript') return jsRunner();
  if (task.codeLanguage && !runsInBrowser(task.codeLanguage)) return serverRunner(task.codeLanguage);
  return openPythonRunner();
}

/** What the model answer gives, on a fresh engine of its own. */
export async function expectedOutcome(task: Pick<LessonExercise, 'kind' | 'codeLanguage' | 'setup' | 'solution'>): Promise<RunOutcome> {
  const runner = await openRunner(task);
  try {
    return await runner.run(task.solution);
  } finally {
    runner.close();
  }
}

// ---------------------------------------------------------------- SQL

async function openSqlRunner(setup: string, dialect: SqlDialect): Promise<Runner> {
  const box: SqlSandbox = await openSandbox(setup, dialect);
  return {
    run: async (code) => {
      const meta = metaCommand(code);
      try {
        return { ok: true, table: await box.run(meta ?? code) };
      } catch (err) {
        const e = err as { message?: string; position?: string; hint?: string; detail?: string };
        const message = e.message ?? String(err);
        const pos = Number(e.position);
        const where = Number.isFinite(pos) && pos > 0 ? lineOf(box.lastRan(), pos) : undefined;
        const extra = [e.detail, e.hint].filter(Boolean).join('\n');
        return { ok: false, error: { message, line: where?.line, column: where?.column, details: extra || undefined } };
      }
    },
    reset: () => box.reset(),
    close: () => void box.close(),
    tables: async () => {
      const cols = await box.run(
        "SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, ordinal_position",
      );
      const byTable = new Map<string, TableInfo>();
      for (const [table, column, type] of cols.rows as string[][]) {
        if (!byTable.has(table)) byTable.set(table, { name: table, columns: [] });
        byTable.get(table)!.columns.push({ name: column, type });
      }
      return [...byTable.values()];
    },
  };
}

// ---------------------------------------------------------------- JavaScript

const JS_TIMEOUT_MS = 4000;

/**
 * Line 1 of the worker script; the student's code starts on line 2. console.* prints to the output,
 * and "done" is sent after timers and promises of the code have had a moment to finish.
 */
const JS_PRELUDE =
  "const __fmt=(v)=>typeof v==='string'?v:v===undefined?'undefined':typeof v==='function'?String(v):(()=>{try{return JSON.stringify(v)}catch{return String(v)}})();" +
  "console.log=console.info=console.warn=console.error=(...a)=>postMessage({t:'out',s:a.map(__fmt).join(' ')});" +
  "setTimeout(()=>postMessage({t:'done'}),30);";

function jsRunner(): Runner {
  return {
    run: (code) =>
      new Promise<RunOutcome>((resolve) => {
        const url = URL.createObjectURL(new Blob([`${JS_PRELUDE}\n${code}\n`], { type: 'text/javascript' }));
        const worker = new Worker(url);
        const out: string[] = [];
        const finish = (outcome: RunOutcome) => {
          window.clearTimeout(timer);
          worker.terminate();
          URL.revokeObjectURL(url);
          resolve(outcome);
        };
        const timer = window.setTimeout(
          () => finish({ ok: false, output: out.join('\n'), error: { message: 'timeout' } }),
          JS_TIMEOUT_MS,
        );
        worker.onmessage = (e: MessageEvent<{ t: string; s?: string }>) => {
          if (e.data.t === 'out') out.push(e.data.s ?? '');
          else finish({ ok: true, output: out.join('\n') });
        };
        worker.onerror = (e) => {
          e.preventDefault();
          const line = e.lineno > 1 ? e.lineno - 1 : undefined;
          finish({
            ok: false,
            output: out.join('\n'),
            error: { message: (e.message || 'Error').replace(/^Uncaught\s+/, ''), line, column: line ? e.colno : undefined },
          });
        };
      }),
    reset: async () => {},
    close: () => {},
    tables: async () => [],
  };
}

// ---------------------------------------------------------------- C#, Java, C++ and others

function serverRunner(language: string): Runner {
  return {
    run: async (code) => {
      try {
        const { output, error: raw, errorLine } = await codeApi.run(language, code);
        if (!raw) return { ok: true, output };
        // The server calls the file main.cs; the student sees the name from the editor: Program.cs, practice.cpp…
        const [name] = (codeLanguage(language)?.file ?? 'practice').split('.');
        const error = raw.replace(/\bmain\.(?!dll|exe|jar)(\w+)/g, `${name}.$1`);
        // The first line is the message; the whole text goes to the terminal when there is more of it.
        const [message] = error.split('\n');
        return { ok: false, output, error: { message: message.trim(), line: errorLine ?? undefined, details: error === message ? undefined : error } };
      } catch (err) {
        return { ok: false, error: { message: extractApiError(err) } };
      }
    },
    reset: async () => {},
    close: () => {},
    tables: async () => [],
  };
}

// ---------------------------------------------------------------- Python

const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const PY_TIMEOUT_MS = 8000;
/** Downloading Pyodide (about 10 MB) the first time can take a while on a slow connection. */
const PY_LOAD_TIMEOUT_MS = 120000;

const PY_WORKER = `
importScripts('${PYODIDE_URL}pyodide.js');
const ready = loadPyodide({ indexURL: '${PYODIDE_URL}' });
ready.then(() => postMessage({ ready: true }), (err) => postMessage({ ready: false, message: String(err) }));
self.onmessage = async (e) => {
  const py = await ready;
  const out = [];
  py.setStdout({ batched: (s) => out.push(s) });
  py.setStderr({ batched: (s) => out.push(s) });
  const scope = py.globals.get('dict')();
  try {
    py.runPython(e.data, { globals: scope, filename: 'practice.py' });
    postMessage({ ok: true, out });
  } catch (err) {
    postMessage({ ok: false, out, message: String(err && err.message ? err.message : err) });
  } finally {
    scope.destroy();
  }
};`;

type PyMessage = { ready?: boolean; ok?: boolean; out?: string[]; message?: string };

/**
 * One Pyodide per open task. Loading it is not counted in a run's time limit; a program that runs too long
 * (an endless loop) stops the worker, and a fresh one loads for the next run.
 */
async function openPythonRunner(): Promise<Runner> {
  const url = URL.createObjectURL(new Blob([PY_WORKER], { type: 'text/javascript' }));
  let worker: Worker;
  let ready: Promise<void>;
  const start = () => {
    worker = new Worker(url);
    ready = new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('Python did not load in time.')), PY_LOAD_TIMEOUT_MS);
      worker.onmessage = (e: MessageEvent<PyMessage>) => {
        if (e.data.ready === undefined) return;
        window.clearTimeout(timer);
        if (e.data.ready) resolve();
        else reject(new Error(e.data.message ?? 'Python did not load.'));
      };
      worker.onerror = (e) => {
        e.preventDefault();
        window.clearTimeout(timer);
        reject(new Error(e.message || 'Python did not load (no internet?).'));
      };
    });
  };
  start();
  await ready!;

  return {
    run: async (code) => {
      await ready;
      return new Promise<RunOutcome>((resolve) => {
        const timer = window.setTimeout(() => {
          worker.terminate();
          start();
          ready.catch(() => {});
          resolve({ ok: false, error: { message: 'timeout' } });
        }, PY_TIMEOUT_MS);
        worker.onmessage = (e: MessageEvent<PyMessage>) => {
          if (e.data.ok === undefined) return;
          window.clearTimeout(timer);
          const output = (e.data.out ?? []).join('\n');
          if (e.data.ok) return resolve({ ok: true, output });
          resolve({ ok: false, output, error: pythonError(e.data.message ?? 'Error') });
        };
        worker.postMessage(code);
      });
    },
    reset: async () => {},
    close: () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    },
    tables: async () => [],
  };
}

/** Keeps the last line of a traceback and the line of practice.py it points at. */
function pythonError(traceback: string): RunError {
  const lines = traceback.trim().split('\n');
  const own = [...traceback.matchAll(/File "(?:practice\.py|<exec>)", line (\d+)/g)];
  const line = own.length ? Number(own[own.length - 1][1]) : undefined;
  // Pyodide's own frames (/lib/python…) mean nothing to a student: keep the traceback from practice.py on.
  const own0 = traceback.indexOf('  File "practice.py"');
  const details = own0 >= 0 ? `Traceback (most recent call last):\n${traceback.slice(own0).trim()}` : traceback.trim();
  return { message: lines[lines.length - 1] || traceback, line, details };
}

// ---------------------------------------------------------------- checking

/** Output of a program, compared without trailing spaces and empty lines at the end. */
export const normalizeOutput = (s: string) =>
  s
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');

export type Difference =
  | { kind: 'error' }
  | { kind: 'notSelect' }
  | { kind: 'columns'; got: number; want: number; names: string[] }
  | { kind: 'columnOrder'; names: string[] }
  | { kind: 'rows'; got: number; want: number }
  | { kind: 'order' }
  | { kind: 'missingRow'; row: string }
  | { kind: 'extraRow'; row: string }
  | { kind: 'outputLine'; line: number; got: string; want: string }
  | { kind: 'outputLength'; got: number; want: number };

const show = (v: unknown) => (v === null || v === undefined ? 'NULL' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
const rowText = (r: unknown[]) => `(${r.map(show).join(', ')})`;

/** Null when the attempt is right; otherwise what is different, for the student and for the AI tutor. */
export function findDifference(actual: RunOutcome, expected: RunOutcome, task: Pick<LessonExercise, 'kind' | 'solution'>): Difference | null {
  if (!actual.ok) return { kind: 'error' };
  if (!expected.ok) return null;
  if (task.kind === 'sql') {
    const a = actual.table!;
    const e = expected.table!;
    if (a.columns.length === 0) return { kind: 'notSelect' };
    if (sameResult(a, e, task.solution)) return null;
    if (a.columns.length !== e.columns.length) return { kind: 'columns', got: a.columns.length, want: e.columns.length, names: e.columns };
    // The same values with the columns in another order.
    const col = (t: SqlResult, i: number) => JSON.stringify(t.rows.map((r) => show(r[i])).sort());
    const want = e.columns.map((_, i) => col(e, i));
    const got = a.columns.map((_, i) => col(a, i));
    if ([...want].sort().join() === [...got].sort().join() && want.join() !== got.join()) return { kind: 'columnOrder', names: e.columns };
    if (a.rows.length !== e.rows.length) return { kind: 'rows', got: a.rows.length, want: e.rows.length };
    const keys = (t: SqlResult) => t.rows.map((r) => r.map((v) => show(v).trim()).join('\u0001'));
    const ak = keys(a);
    const ek = keys(e);
    if ([...ak].sort().join('\u0002') === [...ek].sort().join('\u0002')) return { kind: 'order' };
    const missing = e.rows.find((_, i) => !ak.includes(ek[i]));
    if (missing) return { kind: 'missingRow', row: rowText(missing) };
    const extra = a.rows.find((_, i) => !ek.includes(ak[i]));
    return extra ? { kind: 'extraRow', row: rowText(extra) } : { kind: 'order' };
  }
  const got = normalizeOutput(actual.output ?? '');
  const want = normalizeOutput(expected.output ?? '');
  if (got === want) return null;
  const g = got.split('\n');
  const w = want.split('\n');
  for (let i = 0; i < Math.min(g.length, w.length); i++)
    if (g[i] !== w[i]) return { kind: 'outputLine', line: i + 1, got: g[i], want: w[i] };
  return { kind: 'outputLength', got: got ? g.length : 0, want: want ? w.length : 0 };
}
