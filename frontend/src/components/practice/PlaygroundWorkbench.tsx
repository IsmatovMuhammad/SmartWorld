import React, { useRef, useState } from 'react';
import { Database, Lightbulb, Loader2, Play, RotateCcw, Target, Terminal } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { codeLanguage } from '../../lib/codeLanguages';
import { CodeEditor, languageLabel, mainFileName } from './CodeEditor';
import { FileIcon } from './Explorer';
import { appendWord, DifficultyBadge, OutcomeView, TablesPanel, TutorCard, Verdict, type WorkbenchProps } from './PracticeParts';
import { ResizeHandle } from './ResizeHandle';
import { usePanelSizes } from './usePanelSizes';
import { usePracticeSession } from './usePracticeSession';
import { WorkbenchMenu } from './WorkbenchMenu';

/** A titled box under the editor: the expected result or the student's own. */
const ResultPanel: React.FC<{ icon: React.ReactNode; title: string; border?: string; children: React.ReactNode }> = ({ icon, title, border = 'border-white/10', children }) => (
  <section className={`flex h-44 min-w-0 flex-col overflow-hidden rounded-2xl border bg-[#0F172B] transition-colors ${border}`}>
    <h3 className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300">
      {icon}
      {title}
    </h3>
    {children}
  </section>
);

/**
 * Code Playground: a place to try things. The task is an idea for an experiment, the editor starts with a working
 * example, and the output updates on every run. The task counts once the result is the expected one, which is shown
 * under the editor next to the student's own. Errors show their line, and the AI tutor explains them.
 */
export const PlaygroundWorkbench: React.FC<WorkbenchProps> = (props) => {
  const { task, solved, onSolved, draft, onDraft, nav, footer, languageSwitch } = props;
  const { t } = useLanguage();
  const session = usePracticeSession(task, solved, onSolved);
  const [jump, setJump] = useState<{ line: number; at: number } | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const panels = usePanelSizes();
  const sql = task.kind === 'sql';
  const lang = sql ? task.codeLanguage || 'postgresql' : task.codeLanguage;
  const run = () => void session.run(draft);
  const wrong = !!session.outcome && !session.correct;

  const jumpTo = (line: number) => setJump({ line, at: Date.now() });

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#0B1024] lg:flex-row lg:overflow-hidden" style={panels.style}>
      <WorkbenchMenu {...props} language={lang} session={session} editor={editor} onRun={run} onJump={jumpTo} />
      <aside className="shrink-0 border-white/10 bg-[#0D132A] max-lg:border-b lg:w-[var(--explorer-size,18rem)] lg:max-w-[40%] lg:overflow-y-auto">
        {nav}
        {sql && (
          <div className="p-3 pt-0">
            <TablesPanel tables={session.tables} loading={session.loading} onInsert={(name) => onDraft(appendWord(draft, name))} />
          </div>
        )}
        {footer && <div className="p-3 pt-0">{footer}</div>}
      </aside>
      <ResizeHandle panel="explorer" onResize={panels.resize} className="bg-white/10" />

      <main className="min-w-0 flex-1 lg:overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 lg:min-h-full lg:px-8 lg:py-6">
          <header className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <p className="mb-2 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-400">
                Code Playground · {languageLabel(lang)}
                <DifficultyBadge level={task.difficulty} />
              </p>
              <h2 className="whitespace-pre-wrap text-lg font-extrabold leading-snug text-white lg:text-xl">{task.prompt}</h2>
              {task.hint && (
                <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-amber-200">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  {task.hint}
                </p>
              )}
            </div>
            {languageSwitch}
          </header>

          <section className="flex min-h-[360px] shrink-0 grow basis-[360px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0F172B] transition-colors focus-within:border-indigo-400/60">
            <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 py-2 text-sm font-bold text-slate-200">
              <FileIcon language={lang} />
              {mainFileName(lang)}
              <span className="flex-1" />
              {sql && (
                <button type="button" onClick={() => void session.reset()} title={t('practice.sql.resetTitle')} aria-label={t('practice.sql.resetTitle')} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white">
                  <Database className="h-4 w-4" />
                </button>
              )}
              {(task.setup || !sql) && (
                <button type="button" onClick={() => onDraft(sql ? '' : task.setup)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-400 transition hover:bg-white/10 hover:text-white">
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('practice.code.restoreStarter')}
                </button>
              )}
            </div>
            <CodeEditor
              value={draft}
              onChange={onDraft}
              language={lang}
              errorLine={session.errorLine}
              onRun={run}
              jumpTo={jump}
              areaRef={editor}
              ariaLabel={t('practice.inputLabel')}
              placeholder={sql ? 'SELECT …' : (codeLanguage(lang)?.print ?? '')}
              className="min-h-0 flex-1 !bg-[#0F172B]"
            />
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-4 gap-y-3 border-t border-white/10 px-4 py-3">
              <p className="min-w-0 basis-full text-xs leading-snug text-slate-400 sm:flex-1 sm:basis-0">{t('practice.playground.note')}</p>
              <span className="hidden shrink-0 text-xs text-slate-500 md:inline">Ctrl + Enter</span>
              <button
                type="button"
                onClick={run}
                disabled={session.loading || session.running || !!session.engineError || !draft.trim()}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#3C8A2C] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#449F33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:opacity-50"
              >
                {session.running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" fill="currentColor" />}
                {t('practice.playground.check')}
              </button>
            </div>
          </section>

          <Verdict session={session} />
          <TutorCard session={session} onJump={jumpTo} />

          <div className="grid gap-4 md:grid-cols-2">
            {!session.broken && (
              <ResultPanel icon={<Target className="h-4 w-4 text-indigo-300" />} title={t('practice.sql.expected')}>
                <OutcomeView outcome={session.expected} empty="…" />
              </ResultPanel>
            )}
            <ResultPanel
              icon={<Terminal className="h-4 w-4 text-indigo-300" />}
              title={sql ? t('practice.sql.result') : t('practice.code.output')}
              border={session.correct ? 'border-emerald-400/60' : wrong ? 'border-rose-400/60' : undefined}
            >
              {session.engineError ? (
                <p className="overflow-auto p-4 font-mono text-sm text-rose-400">
                  {t('practice.engineFailed')} {session.engineError}
                </p>
              ) : session.loading ? (
                <p className="m-auto flex items-center gap-2 p-4 text-sm text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t(lang === 'python' ? 'practice.code.loadingPython' : 'practice.starting')}
                </p>
              ) : (
                <OutcomeView outcome={session.outcome} empty={t('practice.playground.empty')} />
              )}
            </ResultPanel>
          </div>
        </div>
      </main>
    </div>
  );
};
