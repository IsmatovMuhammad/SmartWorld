import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Heart, Lock, Sparkles, X, XCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import leoImage from '../../../assets/leo.png';
import { Mascot } from '../../../components/Mascot/Mascot';
import type { MascotState } from '../../../components/Mascot/mascotStates';
import { useLanguage } from '../../../context/LanguageContext';
import { studentApi } from '../../../lib/api';
import { extractApiError } from '../../../lib/axios';
import { useApi } from '../../../lib/useApi';
import type { PathLevelDetail, PathLevelResult } from '../../../types';
import {
  BuildExercise,
  ListenExercise,
  MatchExercise,
  PictureExercise,
  TranslateExercise,
  useExerciseTitle,
  type AnswerValue,
  type NativeLang,
} from './LessonExercises';
import { playSound, speakEnglish } from './lessonAudio';
import { sameAnswer, type Exercise } from './pathLevels';

const HEARTS = 5;
type Phase = 'answer' | 'correct' | 'wrong';
type Screen = 'lesson' | 'finished' | 'noHearts';

const isRight = (ex: Exercise, value: AnswerValue): boolean => {
  if (value == null) return false;
  switch (ex.kind) {
    case 'picture':
      return value === ex.answer;
    case 'listen':
      return value === ex.options[0];
    case 'translate':
      return value === '0';
    case 'build':
      return sameAnswer(value, ex.answer);
    case 'match':
      return value === 'done';
  }
};

const rightAnswerText = (ex: Exercise, lang: NativeLang): string => {
  switch (ex.kind) {
    case 'picture':
      return ex.answer;
    case 'listen':
      return ex.options[0];
    case 'translate':
      return ex.options[0][lang];
    case 'build':
      return ex.answer;
    case 'match':
      return '';
  }
};

/** English to say aloud after a right answer. */
const englishOf = (ex: Exercise): string | null =>
  ex.kind === 'build' ? ex.answer : ex.kind === 'translate' ? ex.en : null;

const BIG_BUTTON =
  'h-[50px] min-w-[150px] rounded-2xl px-6 text-[15px] font-extrabold uppercase tracking-wider transition-[transform,box-shadow,background-color] duration-100 focus:outline-none focus-visible:ring-4';
const GREEN_BUTTON = `${BIG_BUTTON} bg-[#6C63FF] text-white shadow-[0_8px_20px_-10px_#4F46E5] hover:bg-[#7F78FF] active:scale-[0.98] active:shadow-none focus-visible:ring-[#6C63FF]/30`;
const RED_BUTTON = `${BIG_BUTTON} bg-[#F43F5E] text-white shadow-[0_8px_20px_-10px_#E11D48] hover:bg-[#FB7185] active:scale-[0.98] active:shadow-none focus-visible:ring-[#F43F5E]/30`;
const OFF_BUTTON = `${BIG_BUTTON} cursor-default bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500`;

const ExerciseView: React.FC<{
  ex: Exercise;
  lang: NativeLang;
  value: AnswerValue;
  onChange: (v: AnswerValue) => void;
  locked: boolean;
  correct: boolean | null;
}> = (props) => {
  const title = useExerciseTitle(props.ex, props.lang);
  const { ex, ...rest } = props;
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <h2 className="text-2xl font-extrabold text-slate-800 sm:text-3xl dark:text-white">{title}</h2>
      {ex.kind === 'picture' && <PictureExercise ex={ex} {...rest} />}
      {ex.kind === 'listen' && <ListenExercise ex={ex} {...rest} />}
      {ex.kind === 'translate' && <TranslateExercise ex={ex} {...rest} />}
      {ex.kind === 'build' && <BuildExercise ex={ex} {...rest} />}
      {ex.kind === 'match' && <MatchExercise ex={ex} {...rest} />}
    </div>
  );
};

/** One level of the learning path, played Duolingo-style: hearts, Check, instant feedback, a result screen. */
export const StudentPathLessonPage: React.FC = () => {
  const { levelId } = useParams();
  const id = Number(levelId);
  const { t } = useLanguage();
  const navigate = useNavigate();
  // The backend refuses a level the student has not enough XP for, so a typed URL cannot skip ahead.
  const state = useApi(() => studentApi.pathLevel(id), [id]);
  const pageStyle = { fontFamily: "'Nunito', sans-serif" };

  if (state.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white dark:bg-slate-950">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-[#6C63FF]" />
      </div>
    );
  }
  if (!state.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-6 text-center dark:bg-slate-950" style={pageStyle}>
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
          <Lock className="h-11 w-11" strokeWidth={2.5} />
        </div>
        <h1 className="max-w-md text-2xl font-extrabold text-slate-800 dark:text-white">{state.error}</h1>
        <button type="button" onClick={() => navigate('/student/path')} className={`${GREEN_BUTTON} mt-2 inline-flex items-center justify-center gap-2`}>
          <ArrowLeft className="h-5 w-5" />
          {t('path.back')}
        </button>
      </div>
    );
  }
  return <LessonPlayer key={state.data.id} level={state.data} />;
};

const LessonPlayer: React.FC<{ level: PathLevelDetail }> = ({ level }) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const lang: NativeLang = language === 'tg' ? 'tg' : 'ru';
  const total = level.exercises.length;

  const [queue, setQueue] = useState<number[]>(() => level.exercises.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [solved, setSolved] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const [mistakes, setMistakes] = useState(0);
  const [value, setValue] = useState<AnswerValue>(null);
  const [phase, setPhase] = useState<Phase>('answer');
  const [screen, setScreen] = useState<Screen>('lesson');
  const [quitOpen, setQuitOpen] = useState(false);
  const [praise, setPraise] = useState(1);
  const startedAt = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<PathLevelResult | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  /** Sends the finished level; when it fails, the result screen offers to send it again. */
  const saveResult = useCallback(() => {
    setResult(null);
    setSaveError(null);
    studentApi
      .completePathLevel(level.id, mistakes)
      .then(setResult)
      .catch((err) => setSaveError(extractApiError(err)));
  }, [level.id, mistakes]);

  // On the result screen the leopard cheers once, then keeps dancing.
  const [cheer, setCheer] = useState<MascotState>('victory');

  const ex = level.exercises[queue[pos]];

  const check = useCallback(() => {
    if (phase !== 'answer' || value == null) return;
    if (isRight(ex, value)) {
      setPhase('correct');
      setSolved((s) => s + 1);
      setPraise(1 + Math.floor(Math.random() * 4));
      playSound('correct');
      const en = englishOf(ex);
      if (en) speakEnglish(en);
    } else {
      setPhase('wrong');
      setHearts((h) => h - 1);
      setMistakes((m) => m + 1);
      setQueue((q) => [...q, q[pos]]); // ask it again at the end
      playSound('wrong');
    }
  }, [ex, phase, pos, value]);

  // Matching pairs needs no Check: finishing the pairs is the answer.
  const onChange = useCallback(
    (v: AnswerValue) => {
      setValue(v);
      if (ex.kind === 'match' && v === 'done') {
        setPhase('correct');
        setSolved((s) => s + 1);
        setPraise(1 + Math.floor(Math.random() * 4));
        playSound('correct');
      }
    },
    [ex.kind],
  );

  const next = useCallback(() => {
    if (phase === 'answer') return;
    if (hearts <= 0) {
      setScreen('noHearts');
      return;
    }
    if (pos + 1 >= queue.length) {
      saveResult();
      setElapsed(Math.round((Date.now() - startedAt.current) / 1000));
      setScreen('finished');
      playSound('finish');
      return;
    }
    setPos((p) => p + 1);
    setValue(null);
    setPhase('answer');
  }, [hearts, phase, pos, queue.length, saveResult]);

  const restart = () => {
    setQueue(level.exercises.map((_, i) => i));
    setPos(0);
    setSolved(0);
    setHearts(HEARTS);
    setMistakes(0);
    setValue(null);
    setPhase('answer');
    setScreen('lesson');
    setCheer('victory');
    startedAt.current = Date.now();
  };

  // Enter checks, then continues.
  useEffect(() => {
    if (screen !== 'lesson' || quitOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (phase === 'answer') check();
      else next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [check, next, phase, quitOpen, screen]);

  const pageStyle = useMemo(() => ({ fontFamily: "'Nunito', sans-serif" }), []);
  const exit = () => navigate('/student/path');

  if (screen === 'finished') {
    const accuracy = Math.round((total / (total + mistakes)) * 100);
    const time = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
    const stats = [
      { label: t('path.statXp'), value: result ? `⚡ +${result.xpEarned}` : '⚡ …', color: '#FBBF24' },
      { label: t('path.statAccuracy'), value: `🎯 ${accuracy}%`, color: '#10B981' },
      { label: t('path.statTime'), value: `⏱ ${time}`, color: '#0EA5E9' },
    ];
    return (
      <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950" style={pageStyle}>
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <div className="flex h-64 items-end justify-center">
            <Mascot state={cheer} size={256} loop={cheer !== 'victory'} onEnd={() => setCheer('dance')} />
          </div>
          <h1 className="mt-6 text-3xl font-extrabold text-[#FBBF24] sm:text-4xl">{t('path.doneTitle')}</h1>
          {mistakes === 0 && <p className="mt-2 text-base font-bold text-slate-500 dark:text-slate-400">{t('path.perfect', { xp: level.perfectBonusXp })}</p>}
          {result && <p className="mt-1 text-sm font-extrabold text-slate-400">{t('path.totalXp', { xp: result.totalXp })}</p>}
          {result && result.newlyUnlockedLevelIds.length > 0 && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#E0F2FE] px-4 py-2 text-sm font-extrabold text-[#0284C7] dark:bg-sky-950/60 dark:text-sky-300">
              <Sparkles className="h-4 w-4" />
              {t('path.unlockedNew', { n: result.newlyUnlockedLevelIds.length })}
            </p>
          )}
          {saveError && (
            <div className="mt-4 max-w-md rounded-2xl bg-[#FFE4E6] px-4 py-2 text-sm font-bold text-[#E11D48]">
              <p>{saveError}</p>
              <button type="button" onClick={saveResult} className="mt-1 underline">
                {t('path.retry')}
              </button>
            </div>
          )}
          <div className="mt-8 grid w-full max-w-md grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="overflow-hidden rounded-2xl border-2" style={{ borderColor: s.color, backgroundColor: s.color }}>
                <p className="px-1 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-white">{s.label}</p>
                <p className="rounded-t-xl bg-white py-3 text-lg font-extrabold dark:bg-slate-900" style={{ color: s.color }}>
                  {s.value}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div className="border-t-2 border-slate-100 px-6 py-6 dark:border-slate-800">
          <div className="mx-auto flex max-w-4xl justify-end">
            <button type="button" onClick={exit} className={`${GREEN_BUTTON} w-full sm:w-auto`} autoFocus>
              {t('path.continue')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'noHearts') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-6 text-center dark:bg-slate-950" style={pageStyle}>
        <div className="flex h-56 items-end justify-center">
          <Mascot state="sad" size={224} />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white">{t('path.noHeartsTitle')}</h1>
        <p className="text-lg font-bold text-slate-500 dark:text-slate-400">{t('path.noHeartsText')}</p>
        <button type="button" onClick={restart} className={`${GREEN_BUTTON} mt-4 w-full max-w-xs`}>
          {t('path.retry')}
        </button>
        <button type="button" onClick={exit} className="text-sm font-extrabold uppercase tracking-wider text-slate-400 hover:text-slate-600">
          {t('path.quitYes')}
        </button>
      </div>
    );
  }

  const locked = phase !== 'answer';
  const feedback =
    phase === 'correct'
      ? 'bg-[#D1FAE5] dark:bg-emerald-950/70'
      : phase === 'wrong'
        ? 'bg-[#FFE4E6] dark:bg-rose-950/70'
        : 'bg-white dark:bg-slate-950';

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-slate-950" style={pageStyle}>
      {/* Top bar: quit, progress, hearts */}
      <div className="mx-auto flex w-full max-w-4xl items-center gap-4 px-5 pt-6 sm:pt-10">
        <button type="button" onClick={() => setQuitOpen(true)} aria-label={t('path.quitYes')} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
          <X className="h-7 w-7" strokeWidth={3} />
        </button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="relative h-full rounded-full bg-[#6C63FF] transition-[width] duration-500 ease-out" style={{ width: `${Math.max((solved / total) * 100, 4)}%` }}>
            <div className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/35" />
          </div>
        </div>
        <span className={`flex items-center gap-1.5 text-lg font-extrabold text-[#F43F5E] ${phase === 'wrong' ? 'animate-pulse' : ''}`}>
          <Heart className="h-7 w-7 fill-[#F43F5E]" strokeWidth={0} />
          {hearts}
        </span>
      </div>

      {/* Exercise */}
      <div className="mx-auto w-full max-w-2xl flex-1 px-5 pb-48 pt-8 sm:pt-12">
        <ExerciseView key={pos} ex={ex} lang={lang} value={value} onChange={onChange} locked={locked} correct={phase === 'answer' ? null : phase === 'correct'} />
      </div>

      {/* Bottom bar: Check, then feedback and Continue */}
      <div className={`fixed inset-x-0 bottom-0 border-t-2 border-slate-100 dark:border-slate-800 ${feedback}`}>
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:py-7">
          <div className="min-h-[56px] flex-1">
            {phase === 'correct' && (
              <div className="flex items-center gap-3 text-[#047857] dark:text-emerald-300">
                <CheckCircle2 className="h-14 w-14 shrink-0 fill-white dark:fill-transparent" strokeWidth={2.5} />
                <p className="text-2xl font-extrabold">{t(`path.praise${praise}` as 'path.praise1')}</p>
              </div>
            )}
            {phase === 'wrong' && (
              <div className="flex items-center gap-3 text-[#E11D48] dark:text-rose-300">
                <XCircle className="h-14 w-14 shrink-0 fill-white dark:fill-transparent" strokeWidth={2.5} />
                <div>
                  <p className="text-xl font-extrabold">{t('path.wrong')}</p>
                  <p className="text-base font-bold">{rightAnswerText(ex, lang)}</p>
                </div>
              </div>
            )}
          </div>
          {phase === 'answer' ? (
            ex.kind === 'match' ? (
              <button type="button" disabled className={OFF_BUTTON}>
                {t('path.check')}
              </button>
            ) : (
              <button type="button" onClick={check} disabled={value == null} className={value == null ? OFF_BUTTON : GREEN_BUTTON}>
                {t('path.check')}
              </button>
            )
          ) : (
            <button type="button" onClick={next} className={phase === 'correct' ? GREEN_BUTTON : RED_BUTTON} autoFocus>
              {t('path.continue')}
            </button>
          )}
        </div>
      </div>

      {/* Quit dialog */}
      {quitOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 sm:items-center" onClick={() => setQuitOpen(false)}>
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <img src={leoImage} alt="" aria-hidden draggable={false} className="mx-auto h-28 w-auto" />
            <h2 className="mt-3 text-2xl font-extrabold text-slate-800 dark:text-white">{t('path.quitTitle')}</h2>
            <p className="mt-1 text-base font-bold text-slate-500 dark:text-slate-400">{t('path.quitText')}</p>
            <button type="button" onClick={() => setQuitOpen(false)} className={`${GREEN_BUTTON} mt-6 w-full`} autoFocus>
              {t('path.quitNo')}
            </button>
            <button type="button" onClick={exit} className="mt-4 text-sm font-extrabold uppercase tracking-wider text-[#F43F5E] hover:text-[#E11D48]">
              {t('path.quitYes')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
