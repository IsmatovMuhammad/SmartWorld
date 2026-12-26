import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { codeLanguage, isRunCommand } from '../../lib/codeLanguages';
import { mainFileName } from './CodeEditor';
import { TutorCard } from './PracticeParts';
import type { PracticeSession } from './usePracticeSession';
import type { LogEntry } from './useTerminals';

const COLOR: Record<LogEntry['kind'], string> = {
  cmd: 'text-slate-100',
  out: 'text-slate-200',
  ok: 'font-bold text-emerald-400',
  err: 'text-rose-400',
  info: 'text-slate-400',
};

const Prompt = () => (
  <span className="shrink-0 select-none">
    <span className="text-emerald-400">student</span>
    <span className="text-slate-500">:</span>
    <span className="text-sky-400">~/practice</span>
    <span className="text-slate-500">$ </span>
  </span>
);

/**
 * A terminal the student types in: "python practice.py" runs the program from the editor. It is not a real shell and knows
 * only that command, "run", "clear" and "help". Tab writes the run command, the up and down arrows bring earlier ones back.
 */
export const CodeTerminal: React.FC<{
  language: string;
  code: string;
  session: PracticeSession;
  onRun: (command: string) => void;
  onJump: (line: number) => void;
  /** Puts the cursor in the line at once: for a terminal the student has just opened. */
  autoFocus?: boolean;
}> = ({ language, code, session, onRun, onJump, autoFocus }) => {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  /** How many commands back the arrows went; 0 is the line being typed. */
  const [back, setBack] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const command = codeLanguage(language)?.run ?? 'run';
  const history = session.log.filter((l) => l.kind === 'cmd').map((l) => l.text);
  const busy = session.loading || session.running;

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [session.log, session.running, session.tutor.state]);

  const enter = () => {
    const typed = text.trim();
    if (!typed || busy) return;
    setText('');
    setBack(0);
    if (/^(clear|cls)$/i.test(typed)) return session.clearLog();
    if (isRunCommand(language, typed) && code.trim() && !session.engineError) return onRun(typed);
    const answer: LogEntry = isRunCommand(language, typed)
      ? { kind: 'err', text: session.engineError || t('practice.terminal.empty', { file: mainFileName(language) }) }
      : /^help$/i.test(typed)
        ? { kind: 'info', text: t('practice.terminal.help', { command }) }
        : { kind: 'err', text: t('practice.terminal.unknown', { typed, command }) };
    session.print([{ kind: 'cmd', text: typed }, answer]);
  };

  const recall = (step: number) => {
    const next = Math.min(history.length, Math.max(0, back + step));
    setBack(next);
    setText(next === 0 ? '' : history[history.length - next]);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const actions: Record<string, () => void> = { Enter: enter, ArrowUp: () => recall(1), ArrowDown: () => recall(-1) };
    // Only an unfinished command is completed, so Tab still leaves the terminal otherwise.
    if (!e.shiftKey && text !== command && command.startsWith(text)) actions.Tab = () => setText(command);
    const action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  };

  // A click anywhere puts the cursor in the line, but selecting text to copy must keep the selection.
  const onClick = () => !window.getSelection()?.toString() && input.current?.focus();

  return (
    <div ref={box} onClick={onClick} className="min-h-0 flex-1 cursor-text overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed">
      <p className="mb-1 text-slate-400">{t('practice.terminal.welcome', { command })}</p>
      {session.engineError && (
        <p className="text-rose-400">
          {t('practice.engineFailed')} {session.engineError}
        </p>
      )}
      {session.log.map((l, i) => (
        <pre key={i} className={`whitespace-pre-wrap break-words ${COLOR[l.kind]}`}>
          {l.kind === 'cmd' && <Prompt />}
          {l.text}
        </pre>
      ))}
      {session.tutorInTerminal && session.tutor.state !== 'idle' && (
        <div className="my-2 font-sans">
          <TutorCard session={session} onJump={onJump} />
        </div>
      )}
      {busy ? (
        <p className="flex items-center gap-2 text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {session.loading && t(language === 'python' ? 'practice.code.loadingPython' : 'practice.starting')}
        </p>
      ) : null}
      {/* Only made invisible during a run: display none would take the cursor out of the line. */}
      <label className={`flex items-center whitespace-pre ${busy ? 'h-0 overflow-hidden opacity-0' : ''}`}>
        <Prompt />
        <input
          ref={input}
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={command}
          aria-label={t('practice.ide.terminal')}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-slate-100 caret-emerald-400 outline-none placeholder:text-slate-600"
        />
      </label>
    </div>
  );
};
