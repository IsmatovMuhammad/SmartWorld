import React, { useRef, useState } from 'react';
import { Loader2, Play, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { codeLanguage } from '../../lib/codeLanguages';
import { CodeTerminal } from './CodeTerminal';
import { CodeEditor, languageLabel, mainFileName } from './CodeEditor';
import { Explorer, FileIcon } from './Explorer';
import { appendWord, OutcomeView, TablesPanel, TaskCard, TutorCard, Verdict, type WorkbenchProps } from './PracticeParts';
import { ResizeHandle } from './ResizeHandle';
import { StatusBar } from './StatusBar';
import { TerminalBar } from './TerminalBar';
import { usePanelSizes } from './usePanelSizes';
import { usePracticeSession } from './usePracticeSession';
import { FULL_VIEW, WorkbenchMenu } from './WorkbenchMenu';

const title = 'shrink-0 px-4 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-400';
const heading = `${title} border-b border-white/10`;

/**
 * Online Code Editor, laid out like VS Code: the tasks, the language (or the tables) and the file on the left, the code with
 * a terminal in the middle, where the student runs it (for SQL the result of the query), the task with a hint and the expected output on the right.
 * Every run is checked; a wrong one shows the line of the error and the AI tutor explains it.
 */
export const EditorWorkbench: React.FC<WorkbenchProps> = (props) => {
  const { task, solved, onSolved, draft, onDraft, nav, footer, languageSwitch } = props;
  const { t } = useLanguage();
  const session = usePracticeSession(task, solved, onSolved);
  const [jump, setJump] = useState<{ line: number; at: number } | null>(null);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [view, setView] = useState(FULL_VIEW);
  const panels = usePanelSizes();
  const [hint, setHint] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const sql = task.kind === 'sql';
  const lang = sql ? task.codeLanguage || 'postgresql' : task.codeLanguage;
  const starter = sql ? '' : task.setup;
  const fileName = mainFileName(lang);
  const run = (command = codeLanguage(lang)?.run) => {
    setView((v) => ({ ...v, output: true }));
    void session.run(draft, command);
  };
  const closeOutput = () => setView((v) => ({ ...v, output: false }));
  const newTerminal = () => {
    setView((v) => ({ ...v, output: true }));
    session.terminals.add();
  };
  const jumpTo = (line: number) => setJump({ line, at: Date.now() });
  const showHint = () => {
    setView((v) => ({ ...v, task: true }));
    setHint(true);
  };
  const wrong = !!session.outcome && !session.correct && (!session.outcome.ok || !!session.difference);

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={panels.style}>
      <WorkbenchMenu {...props} language={lang} session={session} editor={editor} onRun={() => run()} onJump={jumpTo} onHint={showHint} onClear={sql ? undefined : session.clearLog} onNewTerminal={sql ? undefined : newTerminal} outputLabel={t(sql ? 'practice.sql.result' : 'practice.ide.terminal')} view={view} onView={setView} />
      {/*
        Below 1024px the side panels are "contents": their boxes disappear and their parts join this one column, where
        "order" puts them as a student needs them: task numbers, the task, the tables, the code, then the rest.
      */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto max-lg:bg-[#0F1321] lg:flex-row lg:overflow-hidden">
        {view.explorer && (
          <>
            <aside className="flex shrink-0 flex-col divide-y divide-white/40 border-white/40 bg-[#0F1321] max-lg:contents lg:w-[var(--explorer-size,15rem)] lg:max-w-[40%] lg:overflow-y-auto xl:w-[var(--explorer-size,16rem)]">
              <div className="shrink-0 max-lg:order-1">{nav}</div>
              {sql ? (
                <div className="shrink-0 p-3 max-lg:order-3">
                  <TablesPanel tables={session.tables} loading={session.loading} onInsert={(name) => onDraft(appendWord(draft, name))} />
                </div>
              ) : (
                <div className="shrink-0 px-4 py-3 max-lg:order-5">
                  <p className="mb-1 flex items-center gap-2 text-sm font-extrabold text-slate-100">
                    <FileIcon language={lang} />
                    {languageLabel(lang)}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-400">
                    {lang === 'python' ? t('practice.code.aboutPython') : lang === 'javascript' ? t('practice.code.aboutJs') : t('practice.code.aboutServer', { print: codeLanguage(lang)?.print ?? '' })}
                  </p>
                  {session.loading && (
                    <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                      {t(lang === 'python' ? 'practice.code.loadingPython' : 'practice.starting')}
                    </p>
                  )}
                </div>
              )}
              {/* One file only, and its name is already above the code. */}
              <div className="max-lg:hidden">
                <Explorer files={[{ id: 'main', name: fileName, language: lang }]} current="main" state={solved ? 'solved' : draft === starter ? 'new' : 'changed'} onOpen={() => editor.current?.focus()} />
              </div>
              {footer && <div className="shrink-0 p-3 max-lg:order-1">{footer}</div>}
            </aside>
            <ResizeHandle panel="explorer" onResize={panels.resize} />
          </>
        )}

        <section className="flex min-w-0 flex-1 flex-col max-lg:order-4 max-lg:min-h-[560px]">
          <div className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#0F1321] pr-3">
            <span className="flex items-center gap-2 border-r border-t-2 border-r-white/10 border-t-indigo-400 bg-[#1A2036] px-4 py-2 text-[13px] text-white">
              <FileIcon language={lang} />
              {fileName}
              {session.errorLine ? <span className="h-2 w-2 rounded-full bg-rose-400" /> : null}
            </span>
            <span className="flex-1" />
            {(sql || task.setup) && (
              <button
                type="button"
                onClick={() => (sql ? void session.reset() : onDraft(task.setup))}
                disabled={session.loading || session.running}
                title={sql ? t('practice.sql.resetTitle') : undefined}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-bold text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="max-sm:hidden">{t(sql ? 'practice.reset' : 'practice.code.restoreStarter')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => run()}
              disabled={session.loading || session.running || !!session.engineError || !draft.trim()}
              title="Ctrl + Enter"
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 max-lg:my-1 max-lg:h-10 max-lg:px-4 text-xs font-extrabold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {session.running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" fill="currentColor" />}
              {t('practice.sql.run')}
            </button>
          </div>
          <CodeEditor
            value={draft}
            onChange={onDraft}
            language={lang}
            errorLine={session.errorLine}
            onRun={() => run()}
            onCursor={(line, column) => setCursor({ line, column })}
            jumpTo={jump}
            areaRef={editor}
            placeholder={sql ? 'SELECT …\nFROM …' : (codeLanguage(lang)?.print ?? '')}
            ariaLabel={t('practice.inputLabel')}
            className="min-h-[100px] flex-1 max-lg:min-h-[200px]"
          />
          {view.output && (
            <>
              <ResizeHandle panel="output" onResize={panels.resize} />
              <div className="flex h-[38%] shrink-0 flex-col border-white/40 max-lg:min-h-[180px] max-lg:border-t lg:h-[var(--output-size,38%)] lg:max-h-[calc(100%-140px)] lg:min-h-20 bg-[#0F1321]">
                <div className="flex shrink-0 items-center border-b border-white/10">
                  <p className={title}>{sql ? t('practice.sql.result') : t('practice.ide.terminal')}</p>
                  {!sql && <TerminalBar terminals={session.terminals} onLastRemoved={closeOutput} />}
                </div>
                {sql ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                    {(session.outcome || session.tutor.state !== 'idle') && (
                      <div className="shrink-0 space-y-2 p-3 pb-0 empty:hidden">
                        <Verdict session={session} />
                        <TutorCard session={session} onJump={jumpTo} />
                      </div>
                    )}
                    {session.engineError ? (
                      <p className="p-4 font-mono text-sm text-rose-400">
                        {t('practice.engineFailed')} {session.engineError}
                      </p>
                    ) : (
                      <OutcomeView outcome={session.outcome} empty={t('practice.sql.emptyResult')} />
                    )}
                  </div>
                ) : (
                  <CodeTerminal key={session.terminals.active.id} autoFocus={session.terminals.active.id > 1} language={lang} code={draft} session={session} onRun={run} onJump={jumpTo} />
                )}
              </div>
            </>
          )}
        </section>

        {view.task && (
          <>
            <ResizeHandle panel="task" onResize={panels.resize} />
            <aside className="flex shrink-0 flex-col border-white/40 bg-[#0F1321] max-lg:contents lg:w-[var(--task-size,18rem)] lg:max-w-[40%] lg:overflow-y-auto xl:w-[var(--task-size,20rem)]">
              <div className="shrink-0 space-y-3 border-white/40 p-4 max-lg:order-2 max-lg:border-b">
                <TaskCard task={task} solved={solved} broken={session.broken} hint={hint} onHint={setHint} languageSwitch={languageSwitch} />
              </div>
              <div className="flex min-h-[180px] flex-1 flex-col border-t border-white/10 max-lg:order-5 max-lg:shrink-0">
                <p className={heading}>{t('practice.sql.expected')}</p>
                {session.expected && !session.broken ? <OutcomeView outcome={session.expected} empty="—" /> : <p className="p-4 text-sm text-slate-400">{session.loading ? '…' : '—'}</p>}
              </div>
            </aside>
          </>
        )}
      </div>
      <StatusBar correct={session.correct || solved} problems={wrong ? 1 : 0} busy={session.loading || session.running} cursor={cursor} language={lang} />
    </div>
  );
};
