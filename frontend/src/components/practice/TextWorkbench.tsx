import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { isTypedRight } from '../../lib/questions';
import { languageInText } from '../../lib/codeLanguages';
import { CodeEditor, languageLabel, mainFileName } from './CodeEditor';
import { Explorer, FileIcon } from './Explorer';
import { TaskCard, type WorkbenchProps } from './PracticeParts';
import { ResizeHandle } from './ResizeHandle';
import { StatusBar } from './StatusBar';
import { usePanelSizes } from './usePanelSizes';
import { FULL_VIEW, WorkbenchMenu } from './WorkbenchMenu';

/** Nothing is run for a typed answer, so the menu sees an engine that is always ready. */
const NO_ENGINE = { loading: false, running: false, engineError: '', errorLine: null };

/**
 * A question with a short answer, in the same window as the code tasks: files on the left, the answer in the editor,
 * the question on the right. Enter checks the answer; every try stays in the panel below.
 */
export const TextWorkbench: React.FC<WorkbenchProps> = (props) => {
  const { task, solved, onSolved, draft, onDraft, nav, footer, languageSwitch } = props;
  const { t } = useLanguage();
  const [tries, setTries] = useState<{ text: string; correct: boolean }[]>([]);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [view, setView] = useState(FULL_VIEW);
  const panels = usePanelSizes();
  const [hint, setHint] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const triesEnd = useRef<HTMLDivElement>(null);
  // "Напишите команду C#…" is answered in a C# file; other questions in a plain text file.
  const lang = languageInText(task.prompt)?.id ?? 'text';
  const fileName = mainFileName(lang);
  const last = tries[tries.length - 1];

  // Braces matter: what an effect returns, React later calls as its clean-up.
  // preventScroll: on a phone the page must not jump past the task to the editor.
  useEffect(() => {
    editor.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    triesEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [tries]);

  const check = () => {
    const text = draft.trim();
    if (!text) return;
    const correct = isTypedRight(task, text);
    setTries((all) => [...all, { text, correct }]);
    setView((v) => ({ ...v, output: true }));
    if (correct && !solved) onSolved();
  };

  /** A short answer needs one line, so Enter checks it; Shift+Enter makes a new line. */
  const onKeyDownCapture = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    check();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={panels.style}>
      <WorkbenchMenu
        {...props}
        language={lang}
        session={NO_ENGINE}
        editor={editor}
        onRun={check}
        onJump={() => editor.current?.focus()}
        onClear={() => setTries([])}
        onHint={() => {
          setView((v) => ({ ...v, task: true }));
          setHint(true);
        }}
        view={view}
        onView={setView}
        outputLabel={t('practice.answer.result')}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto max-lg:bg-[#0F1321] lg:flex-row lg:overflow-hidden">
        {view.explorer && (
          <>
            <aside className="flex shrink-0 flex-col divide-y divide-white/40 border-white/40 bg-[#0F1321] max-lg:contents lg:w-[var(--explorer-size,15rem)] lg:max-w-[40%] lg:overflow-y-auto xl:w-[var(--explorer-size,16rem)]">
              <div className="shrink-0 max-lg:order-1">{nav}</div>
              <div className="shrink-0 px-4 py-3 max-lg:order-5">
                <p className="mb-1 flex items-center gap-2 text-sm font-extrabold text-slate-100">
                  <FileIcon language={lang} />
                  {lang === 'text' ? t('practice.kindText') : languageLabel(lang)}
                </p>
                <p className="text-xs leading-relaxed text-slate-400">{t('practice.answer.about')}</p>
              </div>
              <div className="max-lg:hidden">
                <Explorer files={[{ id: 'main', name: fileName, language: lang }]} current="main" state={solved ? 'solved' : draft ? 'changed' : 'new'} onOpen={() => editor.current?.focus()} />
              </div>
              {footer && <div className="shrink-0 p-3 max-lg:order-1">{footer}</div>}
            </aside>
            <ResizeHandle panel="explorer" onResize={panels.resize} />
          </>
        )}

        <section className="flex min-w-0 flex-1 flex-col bg-[#0F1321] max-lg:order-4 max-lg:min-h-[460px]">
          <div className="flex shrink-0 items-center gap-2 border-b border-white/15 pr-3">
            <span className="flex items-center gap-2 border-r border-t-2 border-r-white/15 border-t-indigo-400 bg-white/[0.04] px-4 py-2 text-[13px] text-white">
              <FileIcon language={lang} />
              {fileName}
            </span>
            <span className="flex-1" />
            <button
              type="button"
              onClick={check}
              disabled={!draft.trim()}
              title="Enter"
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 max-lg:my-1 max-lg:h-10 max-lg:px-4 text-xs font-extrabold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" fill="currentColor" />
              {t('practice.answer.check')}
            </button>
          </div>
          <div className="flex min-h-[100px] flex-1 max-lg:min-h-[160px] flex-col" onKeyDownCapture={onKeyDownCapture}>
            <CodeEditor
              value={draft}
              onChange={onDraft}
              language={lang}
              onCursor={(line, column) => setCursor({ line, column })}
              areaRef={editor}
              placeholder={t('practice.answerPlaceholder')}
              ariaLabel={t('practice.kindText')}
              className="flex-1"
            />
          </div>
          {view.output && (
            <>
              <ResizeHandle panel="output" onResize={panels.resize} />
              <div className="flex h-[34%] shrink-0 flex-col border-white/40 max-lg:min-h-[150px] max-lg:border-t lg:h-[var(--output-size,34%)] lg:max-h-[calc(100%-140px)] lg:min-h-20">
                <p className="shrink-0 border-b border-white/10 px-4 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">{t('practice.answer.result')}</p>
                <div aria-live="polite" className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 text-[13px]">
                  {tries.length === 0 && <p className="text-slate-400">{t('practice.keysText')}</p>}
                  {tries.map((x, i) => (
                    <div key={i} className={`flex items-start gap-2 ${x.correct ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {x.correct ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                      <span className="min-w-0">
                        <span className="block whitespace-pre-wrap break-words font-mono text-slate-100">{x.text}</span>
                        <span className="font-bold">{t(x.correct ? 'practice.correct' : 'practice.wrongAnswer')}</span>
                      </span>
                    </div>
                  ))}
                  <div ref={triesEnd} />
                </div>
              </div>
            </>
          )}
        </section>

        {view.task && (
          <>
            <ResizeHandle panel="task" onResize={panels.resize} />
            <aside className="shrink-0 space-y-3 border-white/40 bg-[#0F1321] p-4 max-lg:order-2 max-lg:border-b lg:w-[var(--task-size,18rem)] lg:max-w-[40%] lg:overflow-y-auto xl:w-[var(--task-size,20rem)]">
              <TaskCard task={task} solved={solved} broken={false} hint={hint} onHint={setHint} languageSwitch={languageSwitch} />
            </aside>
          </>
        )}
      </div>
      <StatusBar correct={solved || !!last?.correct} problems={last && !last.correct ? 1 : 0} busy={false} cursor={cursor} language={lang} />
    </div>
  );
};
