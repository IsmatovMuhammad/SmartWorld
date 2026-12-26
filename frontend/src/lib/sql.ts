/**
 * PostgreSQL in the browser (PGlite), for the lesson terminal. Each exercise gets its own small database:
 * the setup SQL creates the practice tables, the student's queries run on them, and the answer is checked
 * by comparing the rows with what the model solution returns. Nothing is sent to the server.
 */
import type { PGlite } from '@electric-sql/pglite';
import { COMPAT_SQL, toPostgres, type SqlDialect } from './sqlDialects';

export interface SqlResult {
  columns: string[];
  rows: unknown[][];
  /** For commands without rows (CREATE, INSERT...): how many rows they touched. */
  affected?: number;
  command?: string;
}

export interface SqlSandbox {
  /** Runs one or more statements (in the sandbox's dialect) and returns the result of the last one with columns. */
  run: (sql: string) => Promise<SqlResult>;
  /** Recreates the practice tables from the setup. */
  reset: () => Promise<void>;
  close: () => Promise<void>;
  /** The text that really ran last time (after the dialect rewrite): error positions refer to it. */
  lastRan: () => string;
}

/**
 * Opens a fresh database with the exercise's tables. The engine (about 3 MB) loads only on first use.
 * A dialect other than PostgreSQL runs in a compatible mode (see sqlDialects.ts).
 */
export async function openSandbox(setup: string, dialect: SqlDialect = 'postgresql'): Promise<SqlSandbox> {
  const { PGlite } = await import('@electric-sql/pglite');
  let db: PGlite;
  let identifiers = new Set<string>();
  let ran = '';
  const open = async () => {
    db = new PGlite();
    await db.waitReady;
    if (dialect !== 'postgresql') await db.exec(COMPAT_SQL);
    if (setup.trim()) await db.exec(toPostgres(setup, dialect));
    const names = await db.query<[string, string]>(
      "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'",
      [],
      { rowMode: 'array' },
    );
    identifiers = new Set(names.rows.flatMap((r) => [String(r[0]).toLowerCase(), String(r[1]).toLowerCase()]));
  };
  await open();

  return {
    run: (sql) => {
      ran = toPostgres(sql, dialect, identifiers);
      return runOn(db, ran);
    },
    reset: async () => {
      await db.close();
      await open();
    },
    close: () => db.close(),
    lastRan: () => ran,
  };
}

async function runOn(db: PGlite, sql: string): Promise<SqlResult> {
  // Rows as arrays: two columns with the same name (a.name, b.name) must both stay.
  const results = await db.exec(sql, { rowMode: 'array' });
  const withRows = [...results].reverse().find((r) => r.fields.length > 0);
  const last = withRows ?? results[results.length - 1];
  if (!last) return { columns: [], rows: [] };
  const columns = last.fields.map((f) => f.name);
  return { columns, rows: last.rows as unknown[][], affected: last.affectedRows };
}

/** Runs the model solution on a separate fresh copy of the tables, so the student's changes can't affect it. */
export async function expectedResult(setup: string, solution: string, dialect: SqlDialect = 'postgresql'): Promise<SqlResult> {
  const sandbox = await openSandbox(setup, dialect);
  try {
    return await sandbox.run(solution);
  } finally {
    await sandbox.close();
  }
}

const cell = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().replace('T', ' ').replace(/\.000Z$|Z$/, '');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

/**
 * The student's answer counts when it returns the same values as the model query, column names aside.
 * Row order matters only when the model query sorts (ORDER BY).
 */
export function sameResult(actual: SqlResult, expected: SqlResult, solution: string): boolean {
  if (actual.columns.length !== expected.columns.length) return false;
  if (actual.rows.length !== expected.rows.length) return false;
  const key = (r: unknown[]) => JSON.stringify(r.map((v) => normalize(cell(v))));
  const a = actual.rows.map(key);
  const e = expected.rows.map(key);
  if (!sortsRows(solution)) {
    a.sort();
    e.sort();
  }
  return a.every((v, i) => v === e[i]);
}

/** ORDER BY of the query itself. One inside brackets (a subquery, OVER (ORDER BY …)) does not sort the result. */
export function sortsRows(sql: string): boolean {
  let text = sql.replace(/'(?:[^']|'')*'/g, "''");
  let before: string;
  do {
    before = text;
    text = text.replace(/\([^()]*\)/g, ' ');
  } while (text !== before);
  return /order\s+by/i.test(text);
}

/** 5 and 5.00, 't' and true are the same answer. */
function normalize(v: string): string {
  const n = Number(v);
  if (v.trim() !== '' && Number.isFinite(n)) return String(n);
  if (v === 't') return 'true';
  if (v === 'f') return 'false';
  return v;
}

/** Formats rows like the psql console. */
export function formatTable(result: SqlResult, rowsWord: (n: number) => string): string {
  if (result.columns.length === 0) {
    return result.affected !== undefined && result.affected > 0 ? `OK, ${rowsWord(result.affected)}` : 'OK';
  }
  const shown = result.rows.slice(0, 50).map((r) => r.map((v) => (v === null ? 'NULL' : cell(v))));
  const widths = result.columns.map((c, i) => Math.min(40, Math.max(c.length, ...shown.map((r) => r[i].length))));
  const pad = (s: string, w: number) => (s.length > w ? s.slice(0, w - 1) + '…' : s.padEnd(w));
  const line = (cells: string[]) => ' ' + cells.map((c, i) => pad(c, widths[i])).join(' | ');
  const out = [line(result.columns), widths.map((w) => '-'.repeat(w + 2)).join('+'), ...shown.map(line)];
  if (result.rows.length > shown.length) out.push(` … ${result.rows.length - shown.length}`);
  out.push(`(${rowsWord(result.rows.length)})`);
  return out.join('\n');
}

/** psql-style helpers: \dt lists the tables, \d name shows a table's columns. */
export function metaCommand(input: string): string | null {
  const text = input.trim();
  if (/^\\dt\b/i.test(text))
    return "SELECT table_name AS \"table\" FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1";
  const describe = /^\\d\s+([A-Za-z_][A-Za-z0-9_]*)\s*;?$/.exec(text);
  if (describe)
    return `SELECT column_name AS "column", data_type AS "type", is_nullable AS "null" FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${describe[1].toLowerCase()}' ORDER BY ordinal_position`;
  return null;
}
