import React, { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { codeLanguage } from '../../lib/codeLanguages';

/**
 * A light code editor: a textarea over a highlighted copy of the text, line numbers, the line with an error
 * marked in red, Tab to indent, Ctrl+Enter to run. Lines do not wrap, so line numbers always match.
 */

const LINE = 24; // px, the same as leading-6
const PAD = 12; // px, the same as py-3

const KEYWORDS: Record<string, string[]> = {
  sql: 'select from where and or not in is null as on join left right inner outer full cross group by order having limit offset distinct insert into values update set delete create table drop alter primary key foreign references union all case when then else end asc desc between like ilike exists top fetch first next rows only with count sum avg min max coalesce ifnull nvl isnull'.split(' '),
  python: 'def return if elif else for while in not and or is None True False import from as class try except finally raise with lambda pass break continue global yield print len range'.split(' '),
  javascript: 'const let var function return if else for while of in new class extends try catch finally throw typeof instanceof null undefined true false break continue switch case default async await this console'.split(' '),
  // One common list for C#, Java, C++, Go and the rest: it only colours words, so it need not be exact.
  other: 'abstract and as async auto await base begin bool boolean break byte case catch char class const continue decimal def default defer defmodule delegate do done double dynamic echo elif else elseif elsif end enum esac extends extern false fi final finally float fn for foreach fun func function global go if impl implements import in include init inline int interface internal is lambda let local long loop match mod module mut my namespace new nil not null nullptr object of or out override package print printf println private program protected protocol pub public puts readonly record ref repeat require return sealed self short sizeof static std string struct sub super switch template then this throw throws trait true try type typedef typename uint unless unsigned until use using val var virtual void when where while with yield Dim Sub Function End Module Imports As If Then Else For Each Next Integer String'.split(' '),
};

const COMMENTS = {
  sql: '--[^\\n]*|/\\*[\\s\\S]*?\\*/',
  slash: '//[^\\n]*|/\\*[\\s\\S]*?\\*/',
  slashHash: '//[^\\n]*|#[^\\n]*|/\\*[\\s\\S]*?\\*/',
  hash: '#[^\\n]*',
  dash: '--[^\\n]*',
  quote: "'[^\\n]*",
};

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Splits the code into comments, strings, numbers and words, and colours them. */
export function highlight(code: string, language: string): string {
  if (language === 'text') return escapeHtml(code) + '\n';
  const known = codeLanguage(language);
  const family = !known ? 'sql' : known.id in KEYWORDS ? known.id : known.id === 'typescript' ? 'javascript' : 'other';
  const words = new Set(KEYWORDS[family]);
  const comment = known ? COMMENTS[known.comment] : COMMENTS.sql;
  const token = new RegExp(`(${comment})|('(?:[^'\\\\\\n]|\\\\.|'')*'?|"(?:[^"\\\\\\n]|\\\\.)*"?|\`[^\`]*\`?)|(\\b\\d+(?:\\.\\d+)?\\b)|([A-Za-z_][\\w]*)`, 'g');
  let html = '';
  let last = 0;
  for (const m of code.matchAll(token)) {
    html += escapeHtml(code.slice(last, m.index));
    const text = escapeHtml(m[0]);
    if (m[1]) html += `<span class="text-slate-500 italic">${text}</span>`;
    else if (m[2]) html += `<span class="text-amber-300">${text}</span>`;
    else if (m[3]) html += `<span class="text-fuchsia-300">${text}</span>`;
    else if (words.has(family === 'sql' ? m[4].toLowerCase() : m[4])) html += `<span class="font-bold text-sky-400">${text}</span>`;
    else html += text;
    last = m.index! + m[0].length;
  }
  return html + escapeHtml(code.slice(last)) + '\n';
}

export const CodeEditor: React.FC<{
  value: string;
  onChange?: (v: string) => void;
  language: string;
  readOnly?: boolean;
  /** Marked in red: the line the error points at. */
  errorLine?: number | null;
  onRun?: () => void;
  onCursor?: (line: number, column: number) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  /** Moves the cursor to this line when it changes (a click on a problem in the IDE). */
  jumpTo?: { line: number; at: number } | null;
  /** The text field itself, for the commands of the menu (undo, select all). */
  areaRef?: React.Ref<HTMLTextAreaElement>;
}> = ({ value, onChange, language, readOnly, errorLine, onRun, onCursor, placeholder, ariaLabel, className = '', jumpTo, areaRef }) => {
  const area = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(areaRef, () => area.current!, []);
  const layer = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const lines = Math.max(1, value.split('\n').length);
  const html = useMemo(() => highlight(value, language), [value, language]);
  const [scrollTop, setScrollTop] = useState(0);

  const sync = () => {
    const el = area.current;
    if (!el) return;
    if (layer.current) {
      layer.current.scrollTop = el.scrollTop;
      layer.current.scrollLeft = el.scrollLeft;
    }
    if (gutter.current) gutter.current.scrollTop = el.scrollTop;
    setScrollTop(el.scrollTop);
  };
  useLayoutEffect(sync, [value]);

  useLayoutEffect(() => {
    const el = area.current;
    if (!el || !jumpTo) return;
    const starts = value.split('\n').slice(0, jumpTo.line - 1).reduce((n, l) => n + l.length + 1, 0);
    el.focus();
    el.setSelectionRange(starts, starts);
    el.scrollTop = Math.max(0, (jumpTo.line - 3) * LINE);
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTo?.at]);

  const cursor = () => {
    const el = area.current;
    if (!el || !onCursor) return;
    const before = el.value.slice(0, el.selectionStart);
    const line = before.split('\n').length;
    onCursor(line, el.selectionStart - before.lastIndexOf('\n'));
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onRun?.();
      return;
    }
    if (readOnly || !onChange) return;
    const el = e.currentTarget;
    const { selectionStart: s, selectionEnd: end } = el;
    // Typed through the browser, so Ctrl+Z also undoes Tab and Enter; without that support the text is put in by hand.
    const insertText = (inserted: string) => {
      if (document.execCommand('insertText', false, inserted)) return;
      onChange(value.slice(0, s) + inserted + value.slice(end));
      requestAnimationFrame(() => el.setSelectionRange(s + inserted.length, s + inserted.length));
    };
    if (e.key === 'Tab') {
      e.preventDefault();
      insertText('  ');
    } else if (e.key === 'Enter') {
      // Keep the indent of the line, and indent one more after ":" (Python) or "{" (JavaScript).
      const lineStart = value.lastIndexOf('\n', s - 1) + 1;
      const indent = /^[ \t]*/.exec(value.slice(lineStart, s))![0];
      const extra = /[:{(]\s*$/.test(value.slice(lineStart, s)) && language !== 'sql' ? '  ' : '';
      e.preventDefault();
      insertText('\n' + indent + extra);
    }
  };

  const text = 'font-mono text-[14px] leading-6';
  return (
    <div className={`relative flex min-h-0 overflow-hidden bg-[#0F1321] ${className}`}>
      <div ref={gutter} className={`${text} w-11 shrink-0 select-none overflow-hidden border-r border-white/5 py-3 pr-2 text-right text-slate-600`} aria-hidden>
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className={errorLine === i + 1 ? 'font-bold text-rose-400' : undefined}>
            {errorLine === i + 1 ? '●' : i + 1}
          </div>
        ))}
        <div style={{ height: 200 }} />
      </div>
      <div className="relative min-w-0 flex-1">
        {errorLine ? (
          <div className="pointer-events-none absolute inset-x-0 bg-rose-500/15" style={{ top: PAD + (errorLine - 1) * LINE - scrollTop, height: LINE }} />
        ) : null}
        <pre
          ref={layer}
          aria-hidden
          className={`${text} pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre px-3 py-3 text-slate-100`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
        <textarea
          ref={area}
          value={value}
          readOnly={readOnly}
          onChange={(e) => onChange?.(e.target.value)}
          onKeyDown={onKeyDown}
          onScroll={sync}
          onKeyUp={cursor}
          onClick={cursor}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          aria-label={ariaLabel}
          placeholder={placeholder}
          className={`${text} absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent px-3 py-3 text-transparent caret-emerald-400 selection:bg-sky-500/30 placeholder:text-slate-600 focus:outline-none`}
        />
      </div>
    </div>
  );
};

export const languageLabel = (lang: string) =>
  ({ postgresql: 'PostgreSQL', mysql: 'MySQL', sqlite: 'SQLite', sqlserver: 'SQL Server', oracle: 'Oracle', text: 'Text' })[lang] ?? codeLanguage(lang)?.name ?? lang;

export const mainFileName = (lang: string) => codeLanguage(lang)?.file ?? (lang === 'text' ? 'answer.txt' : 'query.sql');
