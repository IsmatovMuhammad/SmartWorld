import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Headphones, Loader2, Mic2, Pause, Play, Rewind, Save, Sparkles, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi, aiApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { canTalk, createPlayer, hasVoice, type NarrationPlayer, type PlayerState } from '../../lib/voice';
import type { AiLanguage, CourseLesson, LessonCourseDetail } from '../../types';

const RATES = [0.75, 1, 1.25, 1.5];

/** 75 → "1:15". */
function formatTime(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * "Слушать лекцию": a button that opens a small player for the lesson's narration, read by the computer's
 * voice: play / pause, rewind and skip a few sentences, drag the bar to any place, and change the speed.
 */
export const ListenButton: React.FC<{
  text: string;
  language: AiLanguage;
  variant?: 'light' | 'dark';
  className?: string;
}> = ({ text, language, variant = 'light', className = '' }) => {
  const { t } = useLanguage();
  const [state, setState] = useState<PlayerState | null>(null);
  const player = useRef<NarrationPlayer | null>(null);

  const close = () => {
    player.current?.stop();
    player.current = null;
    setState(null);
  };
  useEffect(() => () => player.current?.stop(), []);
  // A new text (another lesson) closes the old player.
  useEffect(() => close(), [text, language]);

  if (!canTalk || !text.trim()) return null;

  const dark = variant === 'dark';
  const open = () => {
    player.current = createPlayer(text, language, setState);
    player.current.play();
  };

  if (!state)
    return (
      <button
        type="button"
        onClick={open}
        title={hasVoice(language) ? undefined : t('ai.noVoice')}
        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
          dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-indigo-600 text-white hover:bg-indigo-700'
        } ${className}`}
      >
        <Headphones className="h-4 w-4" />
        {t('narration.listen')}
      </button>
    );

  const p = player.current!;
  const icon = `flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
    dark ? 'text-slate-200 hover:bg-white/10' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10'
  }`;
  const pct = state.duration > 0 ? Math.min(100, (state.current / state.duration) * 100) : 0;

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-2xl px-1.5 py-1 ${
        dark ? 'bg-white/10 text-white' : 'border border-slate-200 bg-white text-slate-800 shadow-sm dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-white'
      } ${className}`}
      role="group"
      aria-label={t('narration.listen')}
    >
      <button type="button" onClick={() => p.skip(-10)} className={icon} title={t('narration.back')} aria-label={t('narration.back')}>
        <Rewind className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => (state.playing ? p.pause() : p.play())}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 transition hover:bg-amber-300"
        aria-label={state.playing ? t('narration.pause') : t('narration.play')}
        title={state.playing ? t('narration.pause') : t('narration.play')}
      >
        {state.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
      <button type="button" onClick={() => p.skip(10)} className={icon} title={t('narration.forward')} aria-label={t('narration.forward')}>
        <FastForward className="h-4 w-4" />
      </button>
      <div className="mx-1.5 flex w-28 flex-col sm:w-40">
        <input
          type="range"
          min={0}
          max={Math.max(Math.round(state.duration), 1)}
          step={1}
          value={Math.round(state.current)}
          onChange={(e) => p.seekTo(Number(e.target.value))}
          aria-label={t('narration.position')}
          className="h-1.5 w-full cursor-pointer accent-amber-400"
          style={{ background: `linear-gradient(to right, #FBBF24 ${pct}%, ${dark ? 'rgba(255,255,255,.15)' : '#E2E8F0'} ${pct}%)`, borderRadius: 999 }}
        />
        <span className={`mt-0.5 text-[10px] font-bold ${dark ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
          {formatTime(state.current)} / {formatTime(state.duration)}
        </span>
      </div>
      <button
        type="button"
        onClick={() => p.setRate(RATES[(RATES.indexOf(state.rate) + 1) % RATES.length])}
        className={`h-8 shrink-0 rounded-lg px-2 text-xs font-extrabold transition ${dark ? 'hover:bg-white/10' : 'hover:bg-slate-100 dark:hover:bg-white/10'}`}
        title={t('narration.speed')}
        aria-label={t('narration.speed')}
      >
        {state.rate}×
      </button>
      <button type="button" onClick={close} className={icon} title={t('common.close')} aria-label={t('common.close')}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

/**
 * Admin and SuperAdmin, inside a lesson: "Озвучка ИИ". The neural network writes what a teacher would say
 * about the lecture (its text and PDF); the admin listens, edits and saves it. Students then get
 * "Слушать лекцию".
 */
export const NarrationPanel: React.FC<{
  lesson: CourseLesson;
  onChanged: (course: LessonCourseDetail) => void;
  /** Given, the AI starts writing in this language as soon as the panel opens. */
  autoLanguage?: AiLanguage;
}> = ({ lesson, onChanged, autoLanguage }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [language, setLanguage] = useState<AiLanguage>(autoLanguage ?? (lesson.narrationLanguage === 'en' ? 'en' : 'ru'));
  const [text, setText] = useState(lesson.narration ?? '');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const saved = lesson.narration ?? '';
  const dirty = text.trim() !== saved.trim() || (saved && language !== lesson.narrationLanguage);

  useEffect(() => {
    if (!generating) return;
    const started = Date.now();
    setSeconds(0);
    const id = window.setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [generating]);

  const generate = async () => {
    setGenerating(true);
    try {
      setText(await aiApi.narration(lesson.id, language));
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const autoStarted = useRef(false);
  useEffect(() => {
    // Once only: React's StrictMode runs effects twice, and every request spends the Gemini limit.
    if (!autoLanguage || autoStarted.current) return;
    autoStarted.current = true;
    void generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the panel opens
  }, []);

  const save = async (value: string) => {
    setSaving(true);
    try {
      onChanged(await adminApi.setLessonNarration(lesson.id, value, language));
      toast(value.trim() ? t('narration.saved') : t('narration.removed'), 'success');
      if (!value.trim()) setText('');
    } catch (err) {
      toast(extractApiError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-[#2C3866] dark:bg-[#121A3A]">
      <div className="flex flex-wrap items-center gap-2">
        <Mic2 className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
        <span className="flex-1 text-xs font-extrabold uppercase tracking-wide text-indigo-700 dark:text-indigo-200">
          {t('narration.title')}
          {saved && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{t('narration.ready')}</span>}
        </span>
        <div className="inline-flex rounded-lg bg-white p-0.5 dark:bg-[#0F1530]">
          {(['ru', 'en'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLanguage(l)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold uppercase ${
                language === l ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Nothing written yet: the hint and the button share one row. */}
      <div className={!text && !generating ? 'flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4' : 'space-y-2'}>
        {!text && !generating && <p className="min-w-0 flex-1 text-xs leading-snug text-slate-600 dark:text-slate-400">{t('narration.hint')}</p>}

        {generating ? (
          <p className="flex items-center gap-2 rounded-lg bg-white px-3 py-3 text-xs font-bold text-slate-600 dark:bg-[#0F1530] dark:text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" /> {t('narration.writing', { s: seconds })}
          </p>
        ) : (
          text && (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={20000}
              rows={7}
              className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-[#2C3866] dark:bg-[#0F1530] dark:text-slate-100"
            />
          )
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void generate()}
            disabled={generating || saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2 text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {text ? t('narration.regenerate') : t('narration.generate')}
          </button>
          {text && !generating && <ListenButton text={text} language={language} />}
          {text && dirty && !generating && (
            <button
              type="button"
              onClick={() => void save(text)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t('narration.save')}
            </button>
          )}
          {saved && !generating && (
            <button
              type="button"
              onClick={() => void save('')}
              disabled={saving}
              aria-label={t('narration.remove')}
              title={t('narration.remove')}
              className="ml-auto rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
