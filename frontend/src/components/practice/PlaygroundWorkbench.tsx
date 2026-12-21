import React, { useState } from 'react';
import { Eye, FlaskConical, Loader2, Play, RotateCcw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { CodeEditor, languageLabel } from './CodeEditor';
import { appendWord, DifficultyBadge, OutcomeView, panel, TablesPanel, TutorCard, Verdict, type WorkbenchProps } from './PracticeParts';
import { usePracticeSession } from './usePracticeSession';

/**
 * Code Playground: a place to try things. The task is an idea for an experiment, the editor starts with a working
 * example, and the output updates on every run. Nothing is compared: the task counts once the code runs without
 * an error. Errors still show their line, and the AI tutor explains them.
 */
export const PlaygroundWorkbench: React.FC<WorkbenchProps> = ({ task, solved, onSolved, draft, onDraft, nav, footer }) => {
  const { t } = useLanguage();
  const session = usePracticeSession(task, solved, onSolved);
  const [jump, setJump] = useState<{ line: number; at: number } | null>(null);
  const sql = task.kind === 'sql';
  const lang = sql ? task.codeLanguage || 'postgresql' : task.codeLanguage;
  const run = () => void session.run(draft);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="lg:w-64">{nav}</div>
        <div className={`${panel} flex-1 p-4`}>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-fuchsia-500/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-fuchsia-200">
              <FlaskConical className="h-3.5 w-3.5" />
              Code Playground · {languageLabel(lang)}
            </span>
            <DifficultyBadge level={task.difficulty} />
          </div>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-100">{task.prompt}</p>
          {task.hint && <p className="mt-2 text-sm text-amber-200/90">💡 {task.hint}</p>}
          <p className="mt-2 text-xs text-slate-500">{t('practice.playground.note')}</p>
        </div>
      </div>

      <div className="flex min-h-[460px] flex-1 flex-col gap-3 lg:flex-row">
        <div className={`${panel} flex min-h-[320px] min-w-0 flex-1 flex-col overflow-hidden`}>
          <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
            <button
              type="button"
              onClick={run}
              disabled={session.loading || session.running || !!session.engineError || !draft.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-sm font-extrabold text-white hover:bg-emerald-400 disabled:opacity-50"
            >
              {session.running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" fill="currentColor" />}
              {t('practice.sql.run')}
            </button>
            <span className="hidden text-[11px] text-slate-500 sm:inline">Ctrl + Enter</span>
            <span className="flex-1" />
            {(task.setup || !sql) && (
              <button type="button" onClick={() => onDraft(sql ? '' : task.setup)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-slate-400 hover:bg-white/10 hover:text-white">
                <RotateCcw className="h-3.5 w-3.5" />
                {t('practice.code.restoreStarter')}
              </button>
            )}
            <button type="button" onClick={() => onDraft(task.solution)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-slate-400 hover:bg-white/10 hover:text-white">
              <Eye className="h-3.5 w-3.5" />
              {t('practice.playground.example')}
            </button>
            {sql && (
              <button type="button" onClick={() => void session.reset()} title={t('practice.sql.resetTitle')} className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white">
                <RotateCcw className="h-3.5 w-3.5" />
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
            ariaLabel={t('practice.inputLabel')}
            placeholder={sql ? 'SELECT …' : lang === 'python' ? 'print("Hello!")' : 'console.log("Hello!")'}
            className="min-h-[280px] flex-1"
          />
        </div>

        <div className="flex min-w-0 flex-col gap-3 lg:w-[45%]">
          <Verdict session={session} />
          <TutorCard session={session} onJump={(line) => setJump({ line, at: Date.now() })} />
          <div className={`${panel} flex min-h-[240px] flex-1 flex-col overflow-hidden`}>
            <p className="shrink-0 border-b border-white/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-400">
              {sql ? t('practice.sql.result') : t('practice.code.output')}
            </p>
            {session.engineError ? (
              <p className="p-4 font-mono text-sm text-rose-400">
                {t('practice.engineFailed')} {session.engineError}
              </p>
            ) : session.loading ? (
              <p className="flex items-center gap-2 p-4 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t(lang === 'python' ? 'practice.code.loadingPython' : 'practice.starting')}
              </p>
            ) : (
              <OutcomeView outcome={session.outcome} empty={t('practice.playground.empty')} />
            )}
          </div>
          {sql && <TablesPanel tables={session.tables} loading={session.loading} onInsert={(name) => onDraft(appendWord(draft, name))} />}
          {footer}
        </div>
      </div>
    </div>
  );
};
