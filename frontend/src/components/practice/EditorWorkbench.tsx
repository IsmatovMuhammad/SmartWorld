import React, { useState } from 'react';
import { Code2, Loader2, Play, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { CodeEditor, languageLabel } from './CodeEditor';
import { appendWord, OutcomeView, panel, TablesPanel, TaskCard, TutorCard, Verdict, type WorkbenchProps } from './PracticeParts';
import { usePracticeSession } from './usePracticeSession';

/**
 * Online Code Editor, laid out like sql-practice.com: the tables (or the language) on the left, the editor and the
 * result in the middle, the task with a hint, the model solution and the expected output on the right.
 * Every run is checked; a wrong one shows the line of the error and the AI tutor explains it.
 */
export const EditorWorkbench: React.FC<WorkbenchProps> = ({ task, solved, onSolved, draft, onDraft, nav, footer }) => {
  const { t } = useLanguage();
  const session = usePracticeSession(task, solved, onSolved);
  const [jump, setJump] = useState<{ line: number; at: number } | null>(null);
  const sql = task.kind === 'sql';
  const lang = sql ? task.codeLanguage || 'postgresql' : task.codeLanguage;
  const run = () => void session.run(draft);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4 lg:flex-row lg:overflow-hidden">
      <aside className="flex shrink-0 flex-col gap-3 lg:w-64 lg:overflow-y-auto">
        {nav}
        {sql ? (
          <TablesPanel tables={session.tables} loading={session.loading} onInsert={(name) => onDraft(appendWord(draft, name))} />
        ) : (
          <div className={`${panel} p-4 text-sm text-slate-300`}>
            <p className="mb-1 flex items-center gap-2 font-extrabold text-slate-100">
              <Code2 className="h-4 w-4 text-indigo-300" />
              {languageLabel(lang)}
            </p>
            <p className="text-xs leading-relaxed text-slate-400">{t(lang === 'python' ? 'practice.code.aboutPython' : 'practice.code.aboutJs')}</p>
            {session.loading && (
              <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t(lang === 'python' ? 'practice.code.loadingPython' : 'practice.starting')}
              </p>
            )}
          </div>
        )}
        {footer}
      </aside>

      <section className="flex min-h-[420px] min-w-0 flex-1 flex-col gap-3">
        <div className={`${panel} flex flex-col overflow-hidden`}>
          <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
            <button
              type="button"
              onClick={run}
              disabled={session.loading || session.running || !!session.engineError || !draft.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-sm font-extrabold text-white transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {session.running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" fill="currentColor" />}
              {t('practice.sql.run')}
            </button>
            <span className="hidden text-[11px] text-slate-500 sm:inline">Ctrl + Enter</span>
            <span className="flex-1" />
            {sql ? (
              <button type="button" onClick={() => void session.reset()} disabled={session.loading || session.running} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50" title={t('practice.sql.resetTitle')}>
                <RotateCcw className="h-3.5 w-3.5" />
                {t('practice.reset')}
              </button>
            ) : (
              task.setup && (
                <button type="button" onClick={() => onDraft(task.setup)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-slate-400 hover:bg-white/10 hover:text-white">
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('practice.code.restoreStarter')}
                </button>
              )
            )}
          </div>
          <CodeEditor
            value={draft}
            onChange={onDraft}
            language={lang}
            errorLine={session.errorLine}
            onRun={run}
            jumpTo={jump}
            placeholder={sql ? 'SELECT …\nFROM …' : lang === 'python' ? 'print(…)' : 'console.log(…)'}
            ariaLabel={t('practice.inputLabel')}
            className="h-[42vh] min-h-[200px]"
          />
        </div>

        <Verdict session={session} />
        <TutorCard session={session} onJump={(line) => setJump({ line, at: Date.now() })} />

        <div className={`${panel} flex min-h-[200px] flex-1 flex-col overflow-hidden`}>
          <p className="shrink-0 border-b border-white/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-400">
            {sql ? t('practice.sql.result') : t('practice.code.output')}
          </p>
          {session.engineError ? (
            <p className="p-4 font-mono text-sm text-rose-400">
              {t('practice.engineFailed')} {session.engineError}
            </p>
          ) : (
            <OutcomeView outcome={session.outcome} empty={t(sql ? 'practice.sql.emptyResult' : 'practice.code.emptyOutput')} />
          )}
        </div>
      </section>

      <aside className="flex shrink-0 flex-col gap-3 lg:w-[360px] lg:overflow-y-auto">
        <TaskCard task={task} solved={solved} broken={session.broken} onUseSolution={() => onDraft(task.solution)} />
        <div className={`${panel} flex max-h-[420px] min-h-[160px] flex-col overflow-hidden`}>
          <p className="shrink-0 border-b border-white/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-400">{t('practice.sql.expected')}</p>
          {session.expected && !session.broken ? (
            <OutcomeView outcome={session.expected} empty="—" />
          ) : (
            <p className="p-4 text-sm text-slate-500">{session.loading ? '…' : '—'}</p>
          )}
        </div>
      </aside>
    </div>
  );
};
