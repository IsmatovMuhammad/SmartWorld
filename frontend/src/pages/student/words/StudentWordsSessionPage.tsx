import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Volume2, X, XCircle } from 'lucide-react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Mascot } from '../../../components/Mascot/Mascot';
import { useAuth } from '../../../context/AuthContext';
import { useLanguage } from '../../../context/LanguageContext';
import { canSpeak, playSound, speakEnglish } from '../path/lessonAudio';
import { useToast } from '../../../context/ToastContext';
import { extractApiError } from '../../../lib/axios';
import { useApi } from '../../../lib/useApi';
import { ErrorState } from '../../../components/ui/ErrorState';
import { CATEGORIES, ENTRIES, answerWord, loadWords, pickSession, type DictEntry, type WordsProgress } from './wordsStore';

const BIG =
  'h-[52px] min-w-[150px] rounded-2xl px-6 text-[15px] font-extrabold uppercase tracking-wider transition-[transform,box-shadow] duration-100 active:scale-[0.98] active:shadow-none focus:outline-none';
const GREEN = `${BIG} bg-[#6C63FF] text-white shadow-[0_8px_20px_-10px_#4F46E5] hover:bg-[#7F78FF]`;
const RED = `${BIG} bg-[#F43F5E] text-white shadow-[0_8px_20px_-10px_#E11D48] hover:bg-[#FB7185]`;
const OFF = `${BIG} cursor-default bg-slate-200 text-slate-400 active:translate-y-0 dark:bg-slate-800 dark:text-slate-500`;

const OPTION =
  'flex items-center gap-3 rounded-2xl border-2 border-b-4 px-4 py-4 text-left text-lg font-bold transition-colors duration-100 focus:outline-none disabled:cursor-default';
const OPTION_IDLE = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
const OPTION_SELECTED = 'border-[#7DD3FC] bg-[#E0F2FE] text-[#0284C7] dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-300';
const OPTION_RIGHT = 'border-[#10B981] bg-[#D1FAE5] text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300';
const OPTION_WRONG = 'border-[#F43F5E] bg-[#FFE4E6] text-[#E11D48] dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-300';

type Phase = 'answer' | 'correct' | 'wrong';
type Direction = 'toNative' | 'toEnglish';

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Four answers for a word: the right one and three others, mostly from the same topic. */
function buildOptions(word: DictEntry, label: (e: DictEntry) => string): DictEntry[] {
  const right = label(word);
  const seen = new Set([right.toLowerCase()]);
  const pick = (pool: DictEntry[], out: DictEntry[]) => {
    for (const e of shuffle(pool)) {
      if (out.length >= 3) break;
      const l = label(e).toLowerCase();
      if (e.en === word.en || seen.has(l)) continue;
      seen.add(l);
      out.push(e);
    }
  };
  const others: DictEntry[] = [];
  pick(ENTRIES.filter((e) => e.cat === word.cat), others);
  pick(ENTRIES, others);
  return shuffle([word, ...others]);
}

/** /student/words/review or /student/words/<topic>: each word asked as a question with four answers. */
export const StudentWordsSessionPage: React.FC = () => {
  const { mode } = useParams();
  if (!mode || (mode !== 'review' && !CATEGORIES.some((c) => c.key === mode))) return <Navigate to="/student/words" replace />;
  return <SessionLoader key={mode} mode={mode} />;
};

/** Loads the student's progress from the server before the session picks its words. */
const SessionLoader: React.FC<{ mode: string }> = ({ mode }) => {
  const { user } = useAuth();
  const state = useApi(() => loadWords(user?.userId ?? 'anon'), [user?.userId]);
  if (state.error) return <div className="mx-auto max-w-xl py-16"><ErrorState message={state.error} onRetry={() => void state.reload()} /></div>;
  if (!state.data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#6C63FF]" />
      </div>
    );
  }
  return <Session mode={mode} progress={state.data} />;
};

const Session: React.FC<{ mode: string; progress: WordsProgress }> = ({ mode, progress }) => {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const lang = language === 'tg' ? 'tg' : 'ru';

  const [queue, setQueue] = useState<DictEntry[]>(() => pickSession(progress, mode));
  const [total] = useState(() => queue.length);
  const [pos, setPos] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('answer');
  const [known, setKnown] = useState(0);
  const [missed, setMissed] = useState<Set<string>>(() => new Set());
  const [done, setDone] = useState(false);

  const word = queue[pos];
  // Every other question goes the other way: English → translation, then translation → English.
  const direction: Direction = pos % 2 === 0 ? 'toNative' : 'toEnglish';
  const labelOf = useCallback((e: DictEntry) => (direction === 'toNative' ? e[lang][0] : e.en), [direction, lang]);
  const options = useMemo(() => (word ? buildOptions(word, labelOf) : []), [word, labelOf, pos]); // eslint-disable-line react-hooks/exhaustive-deps

  // Say the English word when it is the question.
  useEffect(() => {
    if (!word || done || direction !== 'toNative') return;
    const id = window.setTimeout(() => speakEnglish(word.en), 250);
    return () => window.clearTimeout(id);
  }, [word, done, pos, direction]);

  const pick = useCallback(
    (en: string) => {
      if (phase !== 'answer') return;
      setSelected(en);
      if (direction === 'toEnglish') speakEnglish(en);
    },
    [direction, phase],
  );

  const check = useCallback(() => {
    if (!word || phase !== 'answer' || !selected) return;
    const right = selected === word.en;
    answerWord(word.en, right).catch((err) => toast(extractApiError(err), 'error'));
    if (right) {
      setPhase('correct');
      playSound('correct');
      if (direction === 'toNative') speakEnglish(word.en);
      if (!missed.has(word.en)) setKnown((k) => k + 1);
    } else {
      setPhase('wrong');
      playSound('wrong');
      // Ask a missed word again at the end of this session, once.
      if (!missed.has(word.en)) {
        setMissed((m) => new Set(m).add(word.en));
        setQueue((q) => [...q, word]);
      }
    }
  }, [direction, missed, phase, selected, toast, word]);

  const next = useCallback(() => {
    if (phase === 'answer') return;
    if (pos + 1 >= queue.length) {
      setDone(true);
      playSound('finish');
      return;
    }
    setPos((p) => p + 1);
    setSelected(null);
    setPhase('answer');
  }, [phase, pos, queue.length]);

  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (phase === 'answer') check();
        else next();
        return;
      }
      const i = Number(e.key) - 1;
      if (phase === 'answer' && Number.isInteger(i) && i >= 0 && i < options.length) pick(options[i].en);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [check, done, next, options, phase, pick]);

  const pageStyle = { fontFamily: "'Nunito', sans-serif" };
  const exit = () => navigate('/student/words');

  if (total === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-6 text-center dark:bg-slate-950" style={pageStyle}>
        <span className="text-7xl">🎉</span>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-white">{t('words.allLearned')}</h1>
        <button type="button" onClick={exit} className={GREEN}>
          {t('path.continue')}
        </button>
      </div>
    );
  }

  if (done) {
    const toRepeat = missed.size;
    return (
      <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950" style={pageStyle}>
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <div className="flex h-60 items-end justify-center">
            <Mascot state={toRepeat === 0 ? 'victory' : 'joy'} size={240} />
          </div>
          <h1 className="mt-6 text-3xl font-extrabold text-[#F97316] sm:text-4xl">{t('words.doneTitle')}</h1>
          <div className="mt-8 grid w-full max-w-sm grid-cols-2 gap-3">
            {[
              { label: t('words.statKnown'), value: `✅ ${known}`, color: '#10B981' },
              { label: t('words.statRepeat'), value: `🔁 ${toRepeat}`, color: '#F97316' },
            ].map((s) => (
              <div key={s.label} className="overflow-hidden rounded-2xl border-2" style={{ borderColor: s.color, backgroundColor: s.color }}>
                <p className="px-1 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-white">{s.label}</p>
                <p className="rounded-t-xl bg-white py-3 text-xl font-extrabold dark:bg-slate-900" style={{ color: s.color }}>
                  {s.value}
                </p>
              </div>
            ))}
          </div>
          {toRepeat > 0 && <p className="mt-4 max-w-sm text-sm font-bold text-slate-500 dark:text-slate-400">{t('words.repeatHint')}</p>}
        </div>
        <div className="border-t-2 border-slate-100 px-6 py-6 dark:border-slate-800">
          <div className="mx-auto flex max-w-4xl justify-end">
            <button type="button" onClick={exit} className={`${GREEN} w-full sm:w-auto`} autoFocus>
              {t('path.continue')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const native = word[lang][0];
  const optionClass = (en: string) => {
    if (phase === 'answer') return en === selected ? OPTION_SELECTED : OPTION_IDLE;
    if (en === word.en) return OPTION_RIGHT;
    if (en === selected) return OPTION_WRONG;
    return `${OPTION_IDLE} opacity-60`;
  };
  const feedback = phase === 'correct' ? 'bg-[#D1FAE5] dark:bg-emerald-950/70' : phase === 'wrong' ? 'bg-[#FFE4E6] dark:bg-rose-950/70' : 'bg-white dark:bg-slate-950';

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950" style={pageStyle}>
      {/* Top bar */}
      <div className="mx-auto flex w-full max-w-4xl items-center gap-4 px-5 pt-6 sm:pt-10">
        <button type="button" onClick={exit} aria-label={t('path.quitYes')} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
          <X className="h-7 w-7" strokeWidth={3} />
        </button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="relative h-full rounded-full bg-[#F97316] transition-[width] duration-500 ease-out"
            style={{ width: `${Math.max(((pos + (phase === 'answer' ? 0 : 1)) / queue.length) * 100, 4)}%` }}
          >
            <div className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/35" />
          </div>
        </div>
        <span className="text-sm font-extrabold text-slate-400">
          {pos + 1}/{queue.length}
        </span>
      </div>

      {/* Question */}
      <div className="mx-auto w-full max-w-2xl flex-1 px-5 pb-48 pt-8 sm:pt-12">
        <h2 className="text-2xl font-extrabold text-slate-800 sm:text-3xl dark:text-white">
          {direction === 'toNative' ? t('words.qToNative') : t('words.qToEnglish')}
        </h2>

        <div className="mt-6 flex items-center justify-center gap-4 rounded-3xl border-2 border-slate-200 bg-slate-50 px-6 py-8 dark:border-slate-800 dark:bg-slate-900/60">
          {direction === 'toNative' ? (
            <>
              {canSpeak && (
                <button
                  type="button"
                  onClick={() => speakEnglish(word.en)}
                  aria-label="Play"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0EA5E9] text-white shadow-[0_8px_20px_-10px_#0284C7] active:scale-[0.98] active:shadow-none"
                >
                  <Volume2 className="h-6 w-6" />
                </button>
              )}
              <div className="text-center">
                <p className="text-4xl font-extrabold text-slate-800 sm:text-5xl dark:text-white">{word.en}</p>
                <p className="mt-1 text-base font-bold text-slate-400">[{word.pron}]</p>
              </div>
            </>
          ) : (
            <p className="text-center text-4xl font-extrabold text-slate-800 sm:text-5xl dark:text-white">{native}</p>
          )}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {options.map((o, i) => (
            <button key={o.en} type="button" disabled={phase !== 'answer'} onClick={() => pick(o.en)} className={`${OPTION} ${optionClass(o.en)}`}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-current text-xs font-extrabold opacity-60">{i + 1}</span>
              <span>{labelOf(o)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className={`fixed inset-x-0 bottom-0 border-t-2 border-slate-100 dark:border-slate-800 ${feedback}`}>
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:py-7">
          <div className="min-h-[56px] flex-1">
            {phase === 'correct' && (
              <div className="flex items-center gap-3 text-[#047857] dark:text-emerald-300">
                <CheckCircle2 className="h-14 w-14 shrink-0 fill-white dark:fill-transparent" strokeWidth={2.5} />
                <div>
                  <p className="text-2xl font-extrabold">{t('path.praise1')}</p>
                  <p className="text-base font-bold">
                    {word.en} — {native}
                  </p>
                </div>
              </div>
            )}
            {phase === 'wrong' && (
              <div className="flex items-center gap-3 text-[#E11D48] dark:text-rose-300">
                <XCircle className="h-14 w-14 shrink-0 fill-white dark:fill-transparent" strokeWidth={2.5} />
                <div>
                  <p className="text-xl font-extrabold">{t('path.wrong')}</p>
                  <p className="text-base font-bold">
                    {word.en} — {native}
                  </p>
                </div>
              </div>
            )}
          </div>
          {phase === 'answer' ? (
            <button type="button" onClick={check} disabled={!selected} className={selected ? GREEN : OFF}>
              {t('path.check')}
            </button>
          ) : (
            <button type="button" onClick={next} className={phase === 'correct' ? GREEN : RED} autoFocus>
              {t('path.continue')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
