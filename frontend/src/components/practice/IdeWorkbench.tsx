import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, FileCode2, FileText, Folder, Loader2, Play, RotateCcw, SquareTerminal, Table2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { CodeEditor, languageLabel, mainFileName } from './CodeEditor';
import { appendWord, DifficultyBadge, OutcomeView, TablesPanel, TaskCard, TutorCard, type WorkbenchProps } from './PracticeParts';
import { describeDifference, describeError, usePracticeSession } from './usePracticeSession';

type FileId = 'main' | 'readme' | 'schema' | 'expected';
type PanelId = 'terminal' | 'problems' | 'result' | 'tutor';

/**
 * IDE: like a real project. Files on the left (the student's file, README with the task, schema.sql or the expected
 * output, read-only), tabs above the editor, and a bottom panel with a terminal, problems (each with its line —
 * a click moves the cursor there), the result and the AI tutor. A status bar shows the cursor and the language.
 */
export const IdeWorkbench: React.FC<WorkbenchProps> = ({ task, solved, onSolved, draft, onDraft, nav, footer }) => {
  const { t } = useLanguage();
  const session = usePracticeSession(task, solved, onSolved);
  const sql = task.kind === 'sql';
  const lang = sql ? task.codeLanguage || 'postgresql' : task.codeLanguage;
  const [file, setFile] = useState<FileId>('main');
  const [tabs, setTabs] = useState<FileId[]>(['main', 'readme']);
  const [panelTab, setPanelTab] = useState<PanelId>('terminal');
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [jump, setJump] = useState<{ line: number; at: number } | null>(null);
  const terminal = useRef<HTMLDivElement>(null);

  useEffect(() => {
    terminal.current?.scrollTo({ top: terminal.current.scrollHeight });
  }, [session.log]);

  // After a run, show what matters: problems when it failed, the tutor when it is thinking.
  useEffect(() => {
    if (!session.outcome) return;
    if (!session.outcome.ok) setPanelTab('problems');
    else if (sql) setPanelTab('result');
  }, [session.outcome, sql]);

  const files: { id: FileId; name: string; icon: React.ReactNode; readOnly: boolean }[] = [
    { id: 'main', name: mainFileName(lang), icon: <FileCode2 className="h-4 w-4 text-sky-300" />, readOnly: false },
    { id: 'readme', name: 'README.md', icon: <FileText className="h-4 w-4 text-slate-300" />, readOnly: true },
    ...(sql
      ? [{ id: 'schema' as const, name: 'schema.sql', icon: <Table2 className="h-4 w-4 text-amber-300" />, readOnly: true }]
      : [{ id: 'expected' as const, name: 'expected_output.txt', icon: <FileText className="h-4 w-4 text-emerald-300" />, readOnly: true }]),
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

  const run = () => {
    open('main');
    void session.run(draft);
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
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Explorer */}
        <aside className="flex shrink-0 flex-col gap-3 overflow-y-auto border-b border-white/10 bg-[#0A0F26] p-3 lg:w-64 lg:border-b-0 lg:border-r">
          {nav}
          <div>
            <p className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              <Folder className="h-3.5 w-3.5" />
              {t('practice.ide.explorer')}
            </p>
            {files.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => open(f.id)}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-mono text-[13px] ${
                  file === f.id ? 'bg-indigo-500/20 text-white' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                {f.icon}
                <span className="truncate">{f.name}</span>
                {f.readOnly && <span className="ml-auto text-[10px] text-slate-500">{t('practice.ide.readOnly')}</span>}
              </button>
            ))}
          </div>
          {sql && <TablesPanel tables={session.tables} loading={session.loading} onInsert={(name) => onDraft(appendWord(draft, name))} />}
          {footer}
        </aside>

        {/* Editor and panel */}
        <section className="flex min-h-[560px] min-w-0 flex-1 flex-col">
          <div className="flex items-center border-b border-white/10 bg-[#0A0F26]">
            <div className="flex min-w-0 flex-1 overflow-x-auto">
              {tabs.map((id) => {
                const f = files.find((x) => x.id === id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFile(id)}
                    className={`flex shrink-0 items-center gap-2 border-r border-white/5 px-3 py-2 font-mono text-[12px] ${
                      file === id ? 'border-t-2 border-t-indigo-400 bg-[#05070F] text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.icon}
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
                onClick={run}
                disabled={session.loading || session.running || !!session.engineError || !draft.trim()}
                className="my-1 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-400 disabled:opacity-50"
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
            onRun={run}
            onCursor={(line, column) => setCursor({ line, column })}
            jumpTo={file === 'main' ? jump : null}
            ariaLabel={t('practice.inputLabel')}
            className="min-h-[240px] flex-1"
          />

          {/* Bottom panel */}
          <div className="flex h-[36vh] min-h-[200px] shrink-0 flex-col border-t border-white/10 bg-[#070B1A]">
            <div className="flex shrink-0 items-center overflow-x-auto border-b border-white/10">
              {panelButton('terminal', t('practice.ide.terminal'), <SquareTerminal className="h-3.5 w-3.5" />)}
              {panelButton(
                'problems',
                t('practice.ide.problems'),
                problems.length ? <span className="rounded-full bg-rose-500 px-1.5 text-[10px] text-white">{problems.length}</span> : null,
              )}
              {panelButton('result', sql ? t('practice.sql.result') : t('practice.code.output'))}
              {panelButton('tutor', t('practice.tutor.title'), session.tutor.state === 'thinking' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bot className="h-3.5 w-3.5" />)}
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {panelTab === 'terminal' && (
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

          {/* Status bar */}
          <div className="flex shrink-0 items-center gap-3 bg-indigo-600 px-3 py-1 text-[11px] font-bold text-white">
            {session.correct || solved ? (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('practice.correct')}
              </span>
            ) : problems.length ? (
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" />
                {problems.length}
              </span>
            ) : null}
            <span className="flex-1" />
            <span>{t('practice.ide.cursor', { line: cursor.line, col: cursor.column })}</span>
            <span>{languageLabel(lang)}</span>
            <span>UTF-8</span>
          </div>
        </section>

        {/* Task */}
        <aside className="flex shrink-0 flex-col gap-3 overflow-y-auto border-t border-white/10 p-3 lg:w-[340px] lg:border-l lg:border-t-0">
          <div className="flex items-center gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">{t('practice.ide.task')}</p>
            <DifficultyBadge level={task.difficulty} />
          </div>
          <TaskCard task={task} solved={solved} broken={session.broken} onUseSolution={() => onDraft(task.solution)} />
        </aside>
      </div>
    </div>
  );
};
