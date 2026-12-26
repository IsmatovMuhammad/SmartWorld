import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Loader2, Play, RotateCcw, SquareTerminal } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { codeLanguage } from '../../lib/codeLanguages';
import { CodeEditor, mainFileName } from './CodeEditor';
import { CodeTerminal } from './CodeTerminal';
import { Explorer, FileIcon } from './Explorer';
import { appendWord, OutcomeView, TablesPanel, TaskCard, TutorCard, type WorkbenchProps } from './PracticeParts';
import { ResizeHandle } from './ResizeHandle';
import { StatusBar } from './StatusBar';
import { TerminalBar } from './TerminalBar';
import { usePanelSizes } from './usePanelSizes';
import { describeDifference, describeError, usePracticeSession } from './usePracticeSession';
import { FULL_VIEW, WorkbenchMenu } from './WorkbenchMenu';

type FileId = 'main' | 'readme' | 'schema' | 'expected';
type PanelId = 'terminal' | 'problems' | 'result' | 'tutor';

/**
 * IDE: like a real project. Files on the left (the student's file, README with the task, schema.sql or the expected
 * output, read-only), tabs above the editor, and a bottom panel with a terminal, problems (each with its line —
 * a click moves the cursor there), the result and the AI tutor. A status bar shows the cursor and the language.
 */
export const IdeWorkbench: React.FC<WorkbenchProps> = (props) => {
  const { task, solved, onSolved, draft, onDraft, nav, footer, languageSwitch } = props;
  const { t } = useLanguage();
  const session = usePracticeSession(task, solved, onSolved);
  const sql = task.kind === 'sql';
  const lang = sql ? task.codeLanguage || 'postgresql' : task.codeLanguage;
  const [file, setFile] = useState<FileId>('main');
  const [tabs, setTabs] = useState<FileId[]>(['main', 'readme']);
  const [panelTab, setPanelTab] = useState<PanelId>('terminal');
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [jump, setJump] = useState<{ line: number; at: number } | null>(null);
  const [view, setView] = useState(FULL_VIEW);
  const panels = usePanelSizes();
  const [hint, setHint] = useState(false);
  const terminal = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    terminal.current?.scrollTo({ top: terminal.current.scrollHeight });
  }, [session.log]);

  // After a query, show what matters: problems when it failed, or its rows. A program's output is in the terminal.
  useEffect(() => {
    if (!session.outcome || !sql) return;
    setPanelTab(session.outcome.ok ? 'result' : 'problems');
  }, [session.outcome, sql]);

  const files: { id: FileId; name: string; language: string; readOnly: boolean }[] = [
    { id: 'main', name: mainFileName(lang), language: lang, readOnly: false },
    { id: 'readme', name: 'README.md', language: 'text', readOnly: true },
    sql ? { id: 'schema', name: 'schema.sql', language: lang, readOnly: true } : { id: 'expected', name: 'expected_output.txt', language: 'text', readOnly: true },
  ];
  const open = (id: FileId) => {
    setFile(id);
    setTabs((list) => (list.includes(id) ? list : [...list, id]));
  };
  const goTo = (line: number) => {
    open('main');
    setJump({ line, at: Date.now() });
  };

  const readme = `# ${t('practice.ide.task')}\n\n${task.prompt}\n\n## ${t('practice.hint')}\n${task.hint || '—'}\n`;
  const expectedText = session.expected?.ok ? (session.expected.output ?? '') : '';
  const content = file === 'main' ? draft : file === 'readme' ? readme : file === 'schema' ? task.setup : expectedText;
  const fileLang = file === 'main' || file === 'schema' ? lang : 'text';

  const problems: { line?: number; text: string }[] = [];
  if (session.outcome && !session.outcome.ok) problems.push({ line: session.outcome.error.line, text: describeError(session.outcome, t) });
  else if (session.difference && session.difference.kind !== 'error') problems.push({ text: describeDifference(session.difference, t) });

  const run = (command = codeLanguage(lang)?.run) => {
    open('main');
    setView((v) => ({ ...v, output: true }));
    if (!sql) setPanelTab('terminal');
    void session.run(draft, command);
  };

  const closeOutput = () => setView((v) => ({ ...v, output: false }));
  const newTerminal = () => {
    setView((v) => ({ ...v, output: true }));
    setPanelTab('terminal');
    session.terminals.add();
  };

  const panelButton = (id: PanelId, label: string, badge?: React.ReactNode) => (
    <button
      key={id}
      type="button"
      onClick={() => setPanelTab(id)}
      className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide ${
        panelTab === id ? 'border-indigo-400 text-white' : 'border-transparent text-slate-400 hover:text-slate-200'
      }`}
    >
      {label}
      {badge}
    </button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={panels.style}>
      <WorkbenchMenu
        {...props}
        language={lang}
        session={session}
        editor={editor}
        onRun={() => run()}
        onJump={goTo}
        onClear={session.clearLog}
        onNewTerminal={newTerminal}
        onHint={() => {
          setView((v) => ({ ...v, task: true }));
          setHint(true);
        }}
        view={view}
        onView={setView}
      />
      {/*
        Below 1024px the side panels are "contents": their boxes disappear and their parts join this one column, where
        "order" puts them as a student needs them: task numbers, the task, the tables, the code, then the rest.
      */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto max-lg:bg-[#0F1321] lg:flex-row lg:overflow-hidden">
        {/* Explorer */}
        {view.explorer && (
          <>
            <aside className="flex shrink-0 flex-col divide-y divide-white/40 border-white/40 bg-[#0F1321] max-lg:contents lg:w-[var(--explorer-size,15rem)] lg:max-w-[40%] lg:overflow-y-auto xl:w-[var(--explorer-size,16rem)]">
              <div className="shrink-0 max-lg:order-1">{nav}</div>
              <div className="shrink-0 max-lg:order-5">
                <Explorer files={files} current={file} state={solved ? 'solved' : draft === (sql ? '' : task.setup) ? 'new' : 'changed'} onOpen={(id) => open(id as FileId)} />
              </div>
              {sql && (
                <div className="shrink-0 p-3 max-lg:order-3">
                  <TablesPanel tables={session.tables} loading={session.loading} onInsert={(name) => onDraft(appendWord(draft, name))} />
                </div>
              )}
              {footer && <div className="shrink-0 p-3 max-lg:order-1">{footer}</div>}
            </aside>
            <ResizeHandle panel="explorer" onResize={panels.resize} />
          </>
        )}

        {/* Editor and panel */}
        <section className="flex min-w-0 flex-1 flex-col max-lg:order-4 max-lg:min-h-[560px]">
          <div className="flex shrink-0 items-center border-b border-white/10 bg-[#0F1321]">
            <div className="flex min-w-0 flex-1 overflow-x-auto">
              {tabs.map((id) => {
                const f = files.find((x) => x.id === id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFile(id)}
                    className={`flex shrink-0 items-center gap-2 border-r border-t-2 border-r-white/10 px-4 py-2 text-[13px] ${
                      file === id ? 'border-t-indigo-400 bg-[#1A2036] text-white' : 'border-t-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FileIcon language={f.language} />
                    {f.name}
                    {id === 'main' && session.errorLine ? <span className="h-2 w-2 rounded-full bg-rose-400" /> : null}
                  </button>
                );
              })}
            </div>
            <div className="flex shrink-0 items-center gap-2 px-3">
              {sql ? (
                <button type="button" onClick={() => void session.reset()} disabled={session.loading || session.running} title={t('practice.sql.resetTitle')} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50">
                  <RotateCcw className="h-4 w-4" />
                </button>
              ) : (
                task.setup && (
                  <button type="button" onClick={() => onDraft(task.setup)} title={t('practice.code.restoreStarter')} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => run()}
                disabled={session.loading || session.running || !!session.engineError || !draft.trim()}
                className="my-1 inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 max-lg:h-10 max-lg:px-4 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {session.running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" fill="currentColor" />}
                {t('practice.sql.run')}
              </button>
            </div>
          </div>

          <CodeEditor
            key={file}
            value={content}
            onChange={file === 'main' ? onDraft : undefined}
            readOnly={file !== 'main'}
            language={fileLang}
            errorLine={file === 'main' ? session.errorLine : null}
            onRun={() => run()}
            onCursor={(line, column) => setCursor({ line, column })}
            jumpTo={file === 'main' ? jump : null}
            areaRef={editor}
            ariaLabel={t('practice.inputLabel')}
            className="min-h-[100px] flex-1 max-lg:min-h-[240px]"
          />

          {/* Bottom panel */}
          {view.output && <ResizeHandle panel="output" onResize={panels.resize} />}
          <div className={`${view.output ? 'flex' : 'hidden'} h-[38%] shrink-0 flex-col border-white/40 max-lg:min-h-[200px] max-lg:border-t lg:h-[var(--output-size,38%)] lg:max-h-[calc(100%-140px)] lg:min-h-20 bg-[#0F1321]`}>
            <div className="flex shrink-0 items-center overflow-x-auto border-b border-white/10">
              {panelButton('terminal', t('practice.ide.terminal'), <SquareTerminal className="h-3.5 w-3.5" />)}
              {panelButton(
                'problems',
                t('practice.ide.problems'),
                problems.length ? <span className="rounded-full bg-rose-500 px-1.5 text-[10px] text-white">{problems.length}</span> : null,
              )}
              {panelButton('result', sql ? t('practice.sql.result') : t('practice.code.output'))}
              {panelButton('tutor', t('practice.tutor.title'), session.tutor.state === 'thinking' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bot className="h-3.5 w-3.5" />)}
              {panelTab === 'terminal' && <TerminalBar terminals={session.terminals} onLastRemoved={closeOutput} />}
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {panelTab === 'terminal' && !sql && <CodeTerminal key={session.terminals.active.id} autoFocus={session.terminals.active.id > 1} language={lang} code={draft} session={session} onRun={run} onJump={goTo} />}
              {panelTab === 'terminal' && sql && (
                <div ref={terminal} className="min-h-0 flex-1 overflow-y-auto px-4 py-2 font-mono text-[12.5px] leading-relaxed">
                  {session.loading && <p className="text-slate-500">{t(lang === 'python' ? 'practice.code.loadingPython' : 'practice.starting')}</p>}
                  {session.engineError && <p className="text-rose-400">{t('practice.engineFailed')} {session.engineError}</p>}
                  {session.log.map((l, i) => (
                    <pre key={i} className={`whitespace-pre-wrap break-words ${l.kind === 'cmd' ? 'text-sky-300' : l.kind === 'ok' ? 'font-bold text-emerald-400' : l.kind === 'err' ? 'text-rose-400' : l.kind === 'info' ? 'text-slate-500' : 'text-slate-200'}`}>
                      {l.kind === 'cmd' ? `$ run ${mainFileName(lang)}  # ${l.text}` : l.text}
                    </pre>
                  ))}
                </div>
              )}
              {panelTab === 'problems' && (
                <div className="min-h-0 flex-1 overflow-y-auto p-2">
                  {problems.length === 0 ? (
                    <p className="flex items-center gap-2 p-2 text-sm text-slate-500">
                      <CheckCircle2 className="h-4 w-4" />
                      {t('practice.ide.noProblems')}
                    </p>
                  ) : (
                    problems.map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => p.line && goTo(p.line)}
                        className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm text-slate-200 hover:bg-white/5"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        <span className="flex-1 whitespace-pre-wrap">{p.text}</span>
                        <span className="shrink-0 font-mono text-[11px] text-slate-500">
                          {mainFileName(lang)}
                          {p.line ? `:${p.line}` : ''}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
              {panelTab === 'result' && <OutcomeView outcome={session.outcome} empty={t(sql ? 'practice.sql.emptyResult' : 'practice.code.emptyOutput')} />}
              {panelTab === 'tutor' && (
                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                  {session.tutor.state === 'idle' ? <p className="text-sm text-slate-500">{t('practice.tutor.idle')}</p> : <TutorCard session={session} onJump={goTo} />}
                </div>
              )}
            </div>
          </div>
        </section>

        {view.task && (
          <>
            <ResizeHandle panel="task" onResize={panels.resize} />
            <aside className="shrink-0 space-y-3 border-white/40 bg-[#0F1321] p-4 max-lg:order-2 max-lg:border-b lg:w-[var(--task-size,18rem)] lg:max-w-[40%] lg:overflow-y-auto xl:w-[var(--task-size,20rem)]">
              <TaskCard task={task} solved={solved} broken={session.broken} hint={hint} onHint={setHint} languageSwitch={languageSwitch} />
            </aside>
          </>
        )}
      </div>
      <StatusBar correct={session.correct || solved} problems={problems.length} busy={session.loading || session.running} cursor={cursor} language={lang} />
    </div>
  );
};
