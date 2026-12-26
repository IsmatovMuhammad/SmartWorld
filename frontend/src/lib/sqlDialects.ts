/**
 * SQL dialects on the in-browser PostgreSQL. Only PostgreSQL is native; MySQL, SQLite, SQL Server and Oracle run in a
 * compatible mode: their common functions are added to the database (IFNULL, NVL, LEN, GETDATE, YEAR, dual…) and the
 * syntax PostgreSQL does not know is rewritten before a query runs (TOP n, `names`, [names], LIMIT a, b…).
 * Every rewrite keeps the line breaks, so an error's line number still points at the student's own line.
 */

export type SqlDialect = 'postgresql' | 'mysql' | 'sqlite' | 'sqlserver' | 'oracle';

export const SQL_DIALECTS: { id: SqlDialect; name: string; native: boolean }[] = [
  { id: 'postgresql', name: 'PostgreSQL', native: true },
  { id: 'mysql', name: 'MySQL', native: false },
  { id: 'sqlite', name: 'SQLite', native: false },
  { id: 'sqlserver', name: 'SQL Server', native: false },
  { id: 'oracle', name: 'Oracle', native: false },
];

export const isSqlDialect = (d: string): d is SqlDialect => SQL_DIALECTS.some((x) => x.id === d);

export const dialectName = (d: string) => SQL_DIALECTS.find((x) => x.id === d)?.name ?? 'PostgreSQL';

/** Functions of the other dialects, kept in their own schema so they never show among the practice tables. */
export const COMPAT_SQL = `
CREATE SCHEMA IF NOT EXISTS compat;
CREATE OR REPLACE FUNCTION compat.ifnull(anycompatible, anycompatible) RETURNS anycompatible LANGUAGE sql IMMUTABLE AS 'SELECT coalesce($1, $2)';
CREATE OR REPLACE FUNCTION compat.nvl(anycompatible, anycompatible) RETURNS anycompatible LANGUAGE sql IMMUTABLE AS 'SELECT coalesce($1, $2)';
CREATE OR REPLACE FUNCTION compat.len(text) RETURNS integer LANGUAGE sql IMMUTABLE AS 'SELECT length(rtrim($1))';
CREATE OR REPLACE FUNCTION compat.getdate() RETURNS timestamp LANGUAGE sql STABLE AS 'SELECT localtimestamp(0)';
CREATE OR REPLACE FUNCTION compat.curdate() RETURNS date LANGUAGE sql STABLE AS 'SELECT current_date';
CREATE OR REPLACE FUNCTION compat.ucase(text) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT upper($1)';
CREATE OR REPLACE FUNCTION compat.lcase(text) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT lower($1)';
CREATE OR REPLACE FUNCTION compat.instr(text, text) RETURNS integer LANGUAGE sql IMMUTABLE AS 'SELECT strpos($1, $2)';
CREATE OR REPLACE FUNCTION compat.year(timestamp) RETURNS integer LANGUAGE sql IMMUTABLE AS 'SELECT extract(year FROM $1)::int';
CREATE OR REPLACE FUNCTION compat.month(timestamp) RETURNS integer LANGUAGE sql IMMUTABLE AS 'SELECT extract(month FROM $1)::int';
CREATE OR REPLACE FUNCTION compat.day(timestamp) RETURNS integer LANGUAGE sql IMMUTABLE AS 'SELECT extract(day FROM $1)::int';
CREATE OR REPLACE VIEW compat.dual AS SELECT 'X'::varchar(1) AS dummy;
SET search_path = public, compat;
`;

/** Replaces a match but keeps as many line breaks as it had, so the lines after it do not move. */
const keepLines = (match: string, replacement: string) => {
  const lost = (match.match(/\n/g)?.length ?? 0) - (replacement.match(/\n/g)?.length ?? 0);
  return lost > 0 ? replacement + '\n'.repeat(lost) : replacement;
};

/** Applies a rewrite only outside 'string literals' and -- comments. */
function outsideStrings(sql: string, rewrite: (code: string) => string): string {
  const parts = sql.split(/('(?:[^']|'')*'|--[^\n]*)/g);
  return parts.map((p, i) => (i % 2 === 1 ? p : rewrite(p))).join('');
}

function rewriteDdl(code: string, dialect: SqlDialect): string {
  let s = code;
  if (dialect === 'mysql' || dialect === 'sqlite') {
    s = s.replace(/\b(int(?:eger)?|bigint)(\s*\(\d+\))?(\s+unsigned)?(\s+not\s+null)?\s+auto_?increment\b/gi, (m) => keepLines(m, 'SERIAL'));
    s = s.replace(/\binteger\s+primary\s+key\s+autoincrement\b/gi, (m) => keepLines(m, 'SERIAL PRIMARY KEY'));
    s = s.replace(/\bauto_?increment\b/gi, '');
    s = s.replace(/\)\s*(engine|default\s+charset|charset|collate)\s*=\s*\w+[^;]*/gi, (m) => keepLines(m, ')'));
    s = s.replace(/\bunsigned\b/gi, '');
    s = s.replace(/\btinyint(\s*\(\d+\))?/gi, 'SMALLINT');
    s = s.replace(/\b(int|integer|bigint|smallint)\s*\(\d+\)/gi, '$1');
    s = s.replace(/\bdouble\b(?!\s+precision)/gi, 'DOUBLE PRECISION');
  }
  if (dialect === 'sqlserver') {
    s = s.replace(/\b(int|bigint)\s+identity\s*(\(\s*\d+\s*,\s*\d+\s*\))?/gi, (m) => keepLines(m, 'SERIAL'));
    s = s.replace(/\bn(varchar|char|text)\b/gi, '$1');
    s = s.replace(/\bvarchar\s*\(\s*max\s*\)/gi, 'TEXT');
    s = s.replace(/\bdatetime2?\b/gi, 'TIMESTAMP');
    s = s.replace(/\bbit\b/gi, 'SMALLINT');
    s = s.replace(/^\s*go\s*$/gim, '');
  }
  if (dialect === 'mysql' || dialect === 'sqlite') s = s.replace(/\bdatetime\b/gi, 'TIMESTAMP');
  if (dialect === 'oracle') {
    s = s.replace(/\bvarchar2\b/gi, 'VARCHAR');
    s = s.replace(/\bnumber\s*\(/gi, 'NUMERIC(');
    s = s.replace(/\bnumber\b(?=\s*(,|\)|not\b|null\b|primary\b|default\b))/gi, 'NUMERIC');
  }
  return s;
}

/**
 * Rewrites a query of a dialect into PostgreSQL. identifiers are the lower-case table and column names: in MySQL and
 * SQLite a "double-quoted" word that is not one of them is a string, as those databases treat it.
 */
export function toPostgres(sql: string, dialect: SqlDialect, identifiers: Set<string> = new Set()): string {
  if (dialect === 'postgresql') return sql;
  const rewritten = outsideStrings(sql, (code) => {
    let s = rewriteDdl(code, dialect);
    if (dialect === 'mysql') s = s.replace(/`([^`\n]+)`/g, '"$1"');
    if (dialect === 'sqlserver') s = s.replace(/\[([A-Za-z_][\w ]*)\]/g, '"$1"');
    if (dialect === 'mysql' || dialect === 'sqlite') {
      s = s.replace(/\blimit\s+(\d+)\s*,\s*(\d+)/gi, (m, off, n) => keepLines(m, `LIMIT ${n} OFFSET ${off}`));
      s = s.replace(/"([^"\n]*)"/g, (m, word: string) => (identifiers.has(word.toLowerCase()) ? m : `'${word.replace(/'/g, "''")}'`));
    }
    if (dialect === 'sqlserver') {
      s = s.replace(/\bisnull\s*\(/gi, 'coalesce(');
      s = s.replace(/\bcharindex\s*\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)/gi, 'strpos($2, $1)');
    }
    if (dialect === 'oracle') s = s.replace(/\bsysdate\b/gi, 'localtimestamp(0)');
    return s;
  });
  // TOP moves to the end of the whole statement, so it runs on the full text, not between string literals.
  return dialect === 'sqlserver' ? topToLimit(rewritten) : rewritten;
}

/** SQL Server: "SELECT TOP 5 …;" becomes "SELECT …  LIMIT 5;" (the outer query of a statement). */
function topToLimit(sql: string): string {
  return sql
    .split(/(;)/)
    .map((part) => {
      const top = /\bselect(\s+distinct)?\s+top\s*\(?\s*(\d+)\s*\)?/i.exec(part);
      if (!top) return part;
      const head = part.slice(0, top.index) + keepLines(top[0], `SELECT${top[1] ?? ''} `);
      const tail = part.slice(top.index + top[0].length);
      const trailing = /\s*$/.exec(tail)![0];
      return `${head}${tail.slice(0, tail.length - trailing.length)} LIMIT ${top[2]}${trailing}`;
    })
    .join('');
}

/** The line (1-based) of a character position (1-based) in the text that ran. */
export function lineOf(text: string, position: number): { line: number; column: number } {
  const before = text.slice(0, Math.max(0, position - 1));
  const line = before.split('\n').length;
  const column = position - before.lastIndexOf('\n') - 1;
  return { line, column };
}
