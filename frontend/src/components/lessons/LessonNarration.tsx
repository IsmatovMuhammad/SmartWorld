import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Loader2, Mic2, Save, Sparkles, Square, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { adminApi, aiApi } from '../../lib/api';
import { extractApiError } from '../../lib/axios';
import { canTalk, hasVoice, readAloud, type Reading } from '../../lib/voice';
import type { AiLanguage, CourseLesson, LessonCourseDetail } from '../../types';

/** Plays a lesson's narration with the computer's voice; shows progress while it reads. */
export const ListenButton: React.FC<{
  text: string;
  language: AiLanguage;
  variant?: 'light' | 'dark';
  className?: string;
}> = ({ text, language, variant = 'light', className = '' }) => {
  const { t } = useLanguage();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const reading = useRef<Reading | null>(null);

  useEffect(() => () => reading.current?.stop(), []);
  // A new text (another lesson) stops the old one.
  useEffect(() => {
    reading.current?.stop();
  }, [text]);

  if (!canTalk || !text.trim()) return null;
  const playing = progress !== null;

  const toggle = () => {
    if (playing) {
      reading.current?.stop();
      return;
    }
    setProgress({ done: 0, total: 1 });
    reading.current = readAloud(text, language, {
      onProgress: (done, total) => setProgress({ done, total }),
      onEnd: () => {
        setProgress(null);
        reading.current = null;
      },
    });
  };

  const pct = progress ? Math.round((progress.done / Math.max(progress.total, 1)) * 100) : 0;
  const base =
    variant === 'dark'
      ? playing
        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
        : 'bg-white/10 text-white hover:bg-white/20'
      : playing
        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
        : 'bg-indigo-600 text-white hover:bg-indigo-700';

  return (
    <button
      type="button"
      onClick={toggle}
      title={hasVoice(language) ? undefined : t('ai.noVoice')}
      className={`relative inline-flex items-center gap-1.5 overflow-hidden rounded-xl px-3 py-2 text-xs font-extrabold transition ${base} ${className}`}
    >
      {playing && <span className="absolute inset-y-0 left-0 bg-black/10 transition-all" style={{ width: `${pct}%` }} />}
      <span className="relative inline-flex items-center gap-1.5">
        {playing ? <Square className="h-3.5 w-3.5" /> : <Headphones className="h-4 w-4" />}
        {playing ? t('narration.stop', { p: pct }) : t('narration.listen')}
      </span>
    </button>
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
}> = ({ lesson, onChanged }) => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [language, setLanguage] = useState<AiLanguage>(lesson.narrationLanguage === 'en' ? 'en' : 'ru');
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

      {!text && !generating && <p className="text-xs text-slate-600 dark:text-slate-400">{t('narration.hint')}</p>}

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
  );
};
