import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Loader2, MessageCircleQuestion, Pause, Play, RotateCcw, Send, Sparkles, Terminal, Volume2, VolumeX, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { tutorApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { openRunner, type RunOutcome } from '../../lib/runners';
import { useSavedState } from '../../lib/savedState';
import { isSqlDialect } from '../../lib/sqlDialects';
import type { LessonExample } from '../../types';
import { highlight, languageLabel } from '../practice/CodeEditor';
import { OutcomeView } from '../practice/PracticeParts';
import { useExamplePlayback } from './useExamplePlayback';

const RATES = [0.75, 1, 1.25, 1.5];
/** How many messages of the talk are kept in the browser. */
const KEPT_MESSAGES = 40;

interface Message {
  role: 'student' | 'ai' | 'error';
  text: string;
  /** The line the question was about. */
  line?: number;
}

/**
 * Practice with the AI, full screen, before the tasks. It plays like a lesson at the board: on the left the code is
 * typed letter by letter, on the right is what the voice says about it. A click on a line stops the lesson and shows
 * that line's explanation; if the student still does not understand, they ask, and the AI answers in the chat.
 */
export const LessonExampleView: React.FC<{
  lessonId: string;
  title: string;
  /** Gives the saved example (for a student the AI writes it when there is none yet). */
  load: () => Promise<LessonExample>;
  /** The tasks come next; without it the button only closes the example. */
  onContinue?: () => void;
  onClose: () => void;
}> = ({ lessonId, title, load, onContinue, onClose }) => {
  const { t } = useLanguage();
  const [example, setExample] = useState<LessonExample | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useSavedState<Message[]>(`example_${lessonId}`, () => []);
  const [asking, setAsking] = useState(false);
  const [running, setRunning] = useState(false);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const caret = useRef<HTMLSpanElement>(null);

  const open = async () => {
    setError(null);
    try {
      setExample(await load());
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const openedRef = useRef(false);
  useEffect(() => {
    // React's development mode runs effects twice; the AI must be asked once.
    if (openedRef.current) return;
    openedRef.current = true;
    void open();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    // Capture: the lecture under this window also closes on Escape.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, asking]);

  const run = async () => {
    if (!example) return;
    setRunning(true);
    try {
      setOutcome(await runExample(example));
    } catch (err) {
      setOutcome({ ok: false, error: { message: err instanceof Error ? err.message : String(err) } });
    } finally {
      setRunning(false);
    }
  };

  // When everything is written and explained, the code runs by itself, so the student sees what it does.
  const lesson = useExamplePlayback(example, () => {
    if (example?.codeLanguage !== 'text') void run();
  });
  const { step, typed, playing, muted, rate } = lesson;

  // Keeps the place where the code is being typed in sight, moving only the board and never the page.
  useEffect(() => {
    const box = board.current?.getBoundingClientRect();
    const at = caret.current?.getBoundingClientRect();
    if (!box || !at) return;
    if (at.bottom > box.bottom - 8) board.current!.scrollTop += at.bottom - box.bottom + 40;
    if (at.right > box.right - 8) board.current!.scrollLeft += at.right - box.right + 80;
    else if (at.left < box.left + 40) board.current!.scrollLeft = 0;
  }, [typed]);

  const play = () => {
    setLine(null);
    if (lesson.finished) setOutcome(null);
    lesson.play();
  };

  const restart = () => {
    setLine(null);
    setOutcome(null);
    lesson.restart();
  };

  const goTo = (index: number) => {
    setLine(null);
    lesson.goTo(index);
  };

  const pickLine = (n: number) => {
    const index = example!.steps.findIndex((s) => n >= s.firstLine && n <= s.lastLine);
    lesson.pause();
    if (index >= 0 && index !== step) lesson.goTo(index);
    setLine(n);
  };

  const ask = async (text: string) => {
    const asked = text.trim();
    if (!example || !asked || asking) return;
    const about = line ?? example.steps[step].firstLine;
    setQuestion('');
    lesson.pause();
    setMessages((m) => [...m.filter((x) => x.role !== 'error').slice(-KEPT_MESSAGES), { role: 'student', text: asked, line: about }]);
    setAsking(true);
    try {
      const answer = await tutorApi.askExample(lessonId, example.language, asked, about);
      setMessages((m) => [...m, { role: 'ai', text: answer }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'error', text: extractApiError(err) }]);
    } finally {
      setAsking(false);
    }
  };

  const continueButton = (
    <button
      type="button"
      onClick={onContinue ?? onClose}
      className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-extrabold text-white transition hover:bg-emerald-400"
    >
      {t(onContinue ? 'example.toTasks' : 'example.understood')}
      <ArrowRight className="h-4 w-4" />
    </button>
  );

  const current = example?.steps[step];

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#070B1A] text-white" role="dialog" aria-modal="true" aria-label={t('example.title')}>
      <div className="flex items-center gap-3 border-b border-white/10 bg-[#0B1130] px-4 py-3 sm:px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-extrabold">{t('example.title')}</p>
          <p className="truncate text-xs text-slate-400">{title}</p>
        </div>
        {example && <div className="max-sm:hidden">{continueButton}</div>}
        <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-rose-500/20 hover:text-rose-300" aria-label={t('common.close')}>
          <X className="h-5 w-5" />
        </button>
      </div>

      {!example && !error && (
        <div className="m-auto flex max-w-md flex-col items-center gap-3 p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          <p className="text-sm text-slate-300">{t('example.loading')}</p>
        </div>
      )}

      {error && (
        <div className="m-auto flex max-w-lg flex-col items-center gap-4 p-6 text-center">
          <p className="text-sm text-rose-300">{error}</p>
          <button type="button" onClick={() => void open()} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/15">
            <RotateCcw className="h-4 w-4" />
            {t('example.retry')}
          </button>
          {/* The tasks do not depend on the AI: a failure must not stop the lesson. */}
          {onContinue && continueButton}
        </div>
      )}

      {example && current && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          <section className="flex min-w-0 shrink-0 flex-col gap-3 p-3 sm:p-4 lg:min-h-0 lg:flex-1 lg:shrink">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-indigo-200">
                {example.codeLanguage === 'text' ? t('example.plainText') : languageLabel(example.codeLanguage)}
              </span>
              <span className="min-w-0 flex-1 truncate text-xs text-slate-400">{t('example.clickLine')}</span>
              {example.codeLanguage !== 'text' && (
                <button
                  type="button"
                  onClick={() => {
                    lesson.showAll();
                    void run();
                  }}
                  disabled={running}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-400 disabled:opacity-60"
                >
                  {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Terminal className="h-3.5 w-3.5" />}
                  {t('practice.sql.run')}
                </button>
              )}
            </div>
            <div ref={board} className="overflow-auto rounded-2xl border border-white/10 bg-[#05070F] py-2 lg:min-h-0 lg:flex-1">
              {/* The height of the whole code from the start, so the page does not jump while it is typed. */}
              <div className="min-w-max font-mono text-[14px] leading-7" style={{ minHeight: `${example.code.split('\n').length * 1.75}rem` }}>
                {example.code.slice(0, typed).split('\n').map((text, i, lines) => {
                  const n = i + 1;
                  const typing = n === lines.length && typed < example.code.length;
                  const active = n >= current.firstLine && n <= current.lastLine;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => pickLine(n)}
                      aria-label={t('practice.tutor.line', { n })}
                      aria-pressed={active}
                      className={`flex w-full border-l-4 pr-4 text-left transition ${
                        line === n ? 'border-amber-400 bg-amber-400/15' : active ? 'border-indigo-400 bg-indigo-500/20' : 'border-transparent hover:bg-white/5'
                      }`}
                    >
                      <span className="w-10 shrink-0 select-none pr-3 text-right text-slate-600">{n}</span>
                      {example.codeLanguage === 'text' ? (
                        <span className="whitespace-pre">{text || (typing ? '' : ' ')}</span>
                      ) : (
                        <span className="whitespace-pre" dangerouslySetInnerHTML={{ __html: highlight(text, example.codeLanguage).replace(/\n$/, '') || (typing ? '' : ' ') }} />
                      )}
                      {typing && <span ref={caret} className={`h-5 w-2 self-center bg-indigo-300 ${playing ? '' : 'animate-pulse'}`}>&nbsp;</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#0B1130] px-3 py-2" role="group" aria-label={t('example.title')}>
              <button
                type="button"
                onClick={playing ? lesson.pause : play}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-950 transition hover:bg-amber-300"
                aria-label={t(playing ? 'narration.pause' : 'example.play')}
                title={t(playing ? 'narration.pause' : 'example.play')}
              >
                {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              </button>
              <button type="button" onClick={restart} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10" aria-label={t('example.restart')} title={t('example.restart')}>
                <RotateCcw className="h-4 w-4" />
              </button>
              <div className="flex min-w-24 flex-1 gap-1">
                {example.steps.map((s, i) => (
                  <button
                    key={s.firstLine}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={t('example.step', { n: i + 1, total: example.steps.length })}
                    aria-current={i === step ? 'step' : undefined}
                    className="group flex h-8 flex-1 items-center"
                  >
                    <span className={`h-1.5 w-full rounded-full transition group-hover:bg-amber-200 ${i < step || lesson.finished ? 'bg-amber-400' : i === step ? 'bg-amber-400/60' : 'bg-white/15'}`} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => lesson.setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
                className="h-9 shrink-0 rounded-lg px-2 text-xs font-extrabold text-slate-200 hover:bg-white/10"
                aria-label={`${t('narration.speed')} ${rate}`}
                title={t('narration.speed')}
              >
                {rate}×
              </button>
              <button
                type="button"
                onClick={() => lesson.setMuted(!muted)}
                aria-pressed={muted}
                aria-label={t('example.mute')}
                title={t('example.mute')}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
              >
                {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
              {lesson.preparing && playing && (
                <p className="flex w-full items-center gap-2 text-xs text-indigo-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t('example.voicePreparing')}
                </p>
              )}
              {lesson.noVoice && !muted && <p className="w-full text-xs text-amber-200">{t('example.noVoice')}</p>}
            </div>
            {outcome && (
              <div className="flex max-h-60 min-h-24 shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-black">
                <OutcomeView outcome={outcome} empty="" />
              </div>
            )}
          </section>

          <aside className="flex shrink-0 flex-col gap-3 border-t border-white/10 p-3 sm:p-4 lg:min-h-0 lg:w-[420px] lg:border-l lg:border-t-0">
            <div className="rounded-2xl border border-indigo-400/30 bg-indigo-500/10 p-4">
              <div className="mb-2 flex items-center gap-2">
                <p className="flex-1 text-xs font-extrabold uppercase tracking-wide text-indigo-200">
                  {t('example.step', { n: step + 1, total: example.steps.length })}
                  <span className="ml-2 font-mono normal-case text-slate-400">
                    {current.firstLine === current.lastLine ? current.firstLine : `${current.firstLine}–${current.lastLine}`}
                  </span>
                </p>
                <button type="button" onClick={() => goTo(step - 1)} disabled={step === 0} aria-label={t('example.prev')} className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20 disabled:opacity-30">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(step + 1)}
                  disabled={step === example.steps.length - 1}
                  aria-label={t('example.next')}
                  className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20 disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-100">{current.text}</p>
            </div>

            <div className="flex min-h-48 flex-1 flex-col rounded-2xl border border-white/10 bg-white/[0.03] lg:min-h-0">
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3" aria-live="polite">
                {messages.length === 0 && <p className="p-2 text-center text-sm text-slate-500">{t('example.askHint')}</p>}
                {messages.map((m, i) => (
                  <div key={i} className={`flex ${m.role === 'student' ? 'justify-end' : ''}`}>
                    <p
                      className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                        m.role === 'student' ? 'bg-indigo-500 text-white' : m.role === 'ai' ? 'bg-white/10 text-slate-100' : 'bg-rose-500/15 text-rose-200'
                      }`}
                    >
                      {m.line && <span className="mb-0.5 block text-[11px] font-bold text-indigo-100">{t('practice.tutor.line', { n: m.line })}</span>}
                      {m.text}
                    </p>
                  </div>
                ))}
                {asking && (
                  <p className="flex items-center gap-2 px-2 text-sm text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('example.thinking')}
                  </p>
                )}
                <div ref={chatEnd} />
              </div>
              <div className="space-y-2 border-t border-white/10 p-3">
                <button
                  type="button"
                  onClick={() => void ask(t('example.notClearQuestion'))}
                  disabled={asking}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/15 px-3 py-2 text-xs font-extrabold text-amber-200 hover:bg-amber-400/25 disabled:opacity-50"
                >
                  <MessageCircleQuestion className="h-4 w-4" />
                  {t('example.notClear', { n: line ?? current.firstLine })}
                </button>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void ask(question);
                  }}
                >
                  <input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    maxLength={1000}
                    placeholder={t('example.askPlaceholder')}
                    aria-label={t('example.askPlaceholder')}
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                  <button type="submit" disabled={asking || !question.trim()} aria-label={t('example.send')} className="rounded-xl bg-indigo-500 px-3 text-white hover:bg-indigo-400 disabled:opacity-40">
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </div>
            <div className="sm:hidden">{continueButton}</div>
          </aside>
        </div>
      )}
    </div>
  );
};

/** Runs the example in the browser on a fresh engine of its own. */
export async function runExample(example: LessonExample): Promise<RunOutcome> {
  const runner = await openRunner({
    kind: isSqlDialect(example.codeLanguage) ? 'sql' : 'code',
    codeLanguage: example.codeLanguage,
    setup: example.setup,
  });
  try {
    return await runner.run(example.code);
  } finally {
    runner.close();
  }
}
